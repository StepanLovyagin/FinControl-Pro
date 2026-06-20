using System.Text.Json;
using Microsoft.AspNetCore.Diagnostics;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<ITransactionRepository, FileTransactionRepository>();
builder.Services.AddScoped<IFinanceService, FinanceService>();
builder.Services.AddSingleton<IAppInfoService, AppInfoService>();
builder.Services.AddScoped<IRequestContextService, RequestContextService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod();
    });
});

var registeredServicesList = builder.Services
    .Select(s => new { ServiceName = s.ServiceType.Name, Lifetime = s.Lifetime.ToString() })
    .ToList();

var app = builder.Build();

app.UseCors("AllowAll");

app.UseExceptionHandler(exceptionHandlerApp =>
{
    exceptionHandlerApp.Run(async context =>
    {
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/json";
        var errorMessage = "Внутренняя ошибка сервера. Данные защищены.";
        await context.Response.WriteAsJsonAsync(new { error = errorMessage });
    });
});

app.UseDefaultFiles();
app.UseStaticFiles();

app.Use(async (context, next) =>
{
    var appInfo = context.RequestServices.GetRequiredService<IAppInfoService>();
    var requestContext = context.RequestServices.GetRequiredService<IRequestContextService>();

    context.Response.Headers.Append("X-App-Instance-Id", appInfo.AppInstanceId.ToString());
    context.Response.Headers.Append("X-Request-Id", requestContext.RequestId.ToString());

    await next(context);
});

app.MapGet("/api/transactions", async (IFinanceService financeService) =>
{
    var list = await financeService.GetTransactionsAsync();
    return Results.Ok(list);
});

app.MapPost("/api/transactions", async (TransactionDto dto, IFinanceService financeService) =>
{
    if (dto.Amount <= 0)
    {
        return Results.BadRequest(new { error = "Сумма транзакции должна быть больше нуля." });
    }
    if (string.IsNullOrWhiteSpace(dto.Category))
    {
        return Results.BadRequest(new { error = "Необходимо выбрать категорию." });
    }

    var result = await financeService.CreateTransactionAsync(dto);
    return Results.Created($"/api/transactions/{result.Id}", result);
});

app.MapDelete("/api/transactions/{id:guid}", async (Guid id, IFinanceService financeService) =>
{
    var success = await financeService.DeleteTransactionAsync(id);
    return success ? Results.NoContent() : Results.NotFound(new { error = "Транзакция не найдена." });
});

app.MapDelete("/api/transactions", async (IFinanceService financeService) =>
{
    await financeService.ClearAllTransactionsAsync();
    return Results.NoContent();
});

app.MapGet("/api/forecast/{months:int}", async (int months, IFinanceService financeService) =>
{
    if (months <= 0 || months > 24)
    {
        return Results.BadRequest(new { error = "Срок прогноза должен быть от 1 до 24 месяцев." });
    }

    var forecast = await financeService.GetForecastAsync(months);
    return Results.Ok(forecast);
});

app.MapGet("/api/diag/services", () =>
{
    var sample = registeredServicesList.Take(15);
    return Results.Ok(new { TotalRegistered = registeredServicesList.Count, Sample = sample });
});

app.Run();

public record Transaction(Guid Id, double Amount, string Type, string Category, DateTime Date, string Description);
public record TransactionDto(double Amount, string Type, string Category, string Description);
public record ForecastResult(double CurrentBalance, double MonthlyIncome, double MonthlyExpense, double NetSavings, List<ForecastPoint> Points);
public record ForecastPoint(string Period, double Balance);

public interface ITransactionRepository
{
    Task<List<Transaction>> GetAllAsync();
    Task SaveAllAsync(List<Transaction> transactions);
}

public class FileTransactionRepository : ITransactionRepository
{
    private readonly string _filePath;
    private static readonly SemaphoreSlim _semaphore = new(1, 1);

    public FileTransactionRepository()
    {
        var dataFolder = Path.Combine(AppContext.BaseDirectory, "Data");
        if (!Directory.Exists(dataFolder)) Directory.CreateDirectory(dataFolder);
        _filePath = Path.Combine(dataFolder, "transactions.json");
    }

    public async Task<List<Transaction>> GetAllAsync()
    {
        await _semaphore.WaitAsync();
        try
        {
            if (!File.Exists(_filePath)) return new List<Transaction>();
            var json = await File.ReadAllTextAsync(_filePath);
            return JsonSerializer.Deserialize<List<Transaction>>(json) ?? new List<Transaction>();
        }
        finally
        {
            _semaphore.Release();
        }
    }

    public async Task SaveAllAsync(List<Transaction> transactions)
    {
        await _semaphore.WaitAsync();
        try
        {
            var json = JsonSerializer.Serialize(transactions, new JsonSerializerOptions { WriteIndented = true });
            await File.WriteAllTextAsync(_filePath, json);
        }
        finally
        {
            _semaphore.Release();
        }
    }
}

public interface IFinanceService
{
    Task<List<Transaction>> GetTransactionsAsync();
    Task<Transaction> CreateTransactionAsync(TransactionDto dto);
    Task<bool> DeleteTransactionAsync(Guid id);
    Task<ForecastResult> GetForecastAsync(int months);
    Task ClearAllTransactionsAsync();
}

public class FinanceService : IFinanceService
{
    private readonly ITransactionRepository _repository;

    public FinanceService(ITransactionRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<Transaction>> GetTransactionsAsync()
    {
        return await _repository.GetAllAsync();
    }

    public async Task<Transaction> CreateTransactionAsync(TransactionDto dto)
    {
        var list = await _repository.GetAllAsync();
        var newTx = new Transaction(Guid.NewGuid(), dto.Amount, dto.Type, dto.Category, DateTime.Now, dto.Description);
        list.Add(newTx);
        await _repository.SaveAllAsync(list);
        return newTx;
    }

    public async Task<bool> DeleteTransactionAsync(Guid id)
    {
        var list = await _repository.GetAllAsync();
        var item = list.FirstOrDefault(t => t.Id == id);
        if (item == null) return false;

        list.Remove(item);
        await _repository.SaveAllAsync(list);
        return true;
    }

    public async Task<ForecastResult> GetForecastAsync(int months)
    {
        var list = await _repository.GetAllAsync();
        
        double currentBalance = list.Sum(t => t.Type == "income" ? t.Amount : -t.Amount);
        double totalIncome = list.Where(t => t.Type == "income").Sum(t => t.Amount);
        double totalExpense = list.Where(t => t.Type == "expense").Sum(t => t.Amount);

        double monthlyIncome = totalIncome;
        double monthlyExpense = totalExpense;
        double netSavings = monthlyIncome - monthlyExpense;

        var points = new List<ForecastPoint>();
        double rollingBalance = currentBalance;

        for (int i = 1; i <= months; i++)
        {
            rollingBalance += netSavings;
            points.Add(new ForecastPoint($"Месяц {i}", Math.Round(rollingBalance, 2)));
        }

        return new ForecastResult(currentBalance, monthlyIncome, monthlyExpense, netSavings, points);
    }

    public async Task ClearAllTransactionsAsync()
    {
        await _repository.SaveAllAsync(new List<Transaction>());
    }
}

public interface IAppInfoService { Guid AppInstanceId { get; } }
public class AppInfoService : IAppInfoService
{
    public Guid AppInstanceId { get; } = Guid.NewGuid();
}

public interface IRequestContextService { Guid RequestId { get; } }
public class RequestContextService : IRequestContextService
{
    public Guid RequestId { get; } = Guid.NewGuid();
}