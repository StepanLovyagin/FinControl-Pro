const { useState, useEffect, useMemo } = React;

// Основной компонент приложения
function App() {
  // Состояния для хранения транзакций и параметров прогноза
  const [transactions, setTransactions] = useState([]);
  const [forecastMonths, setMonths] = useState(6);
  const [forecastData, setForecastData] = useState(null);
  
  // Состояния для формы ввода
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Валидация и ошибки (Практика 10)
  const [validationError, setValidationError] = useState('');
  
  // Интерактивные элементы интерфейса (Практика 5)
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Список категорий для типов транзакций
  const categories = {
    income: ['Зарплата', 'Фриланс', 'Инвестиции', 'Подарки', 'Другое'],
    expense: ['Продукты', 'Транспорт', 'Жилье', 'Развлечения', 'Здоровье', 'Другое']
  };

  // Имитация загрузки данных при старте (из LocalStorage или Mock-данных)
  useEffect(() => {
    const saved = localStorage.getItem('fin_transactions');
    if (saved) {
      setTransactions(JSON.parse(saved));
    } else {
      // Стартовые демонстрационные данные
      const defaultData = [
        { id: 1, amount: 85000, type: 'income', category: 'Зарплата', date: '2026-01-10', description: 'Основной оклад' },
        { id: 2, amount: 12000, type: 'expense', category: 'Продукты', date: '2026-01-15', description: 'Закупка на неделю' },
        { id: 3, amount: 4500, type: 'expense', category: 'Транспорт', date: '2026-01-20', description: 'Проездной и такси' },
        { id: 4, amount: 25000, type: 'expense', category: 'Жилье', date: '2026-01-05', description: 'Аренда' }
      ];
      setTransactions(defaultData);
    }
  }, []);

  // Сохранение изменений в локальное хранилище
  useEffect(() => {
    localStorage.setItem('fin_transactions', JSON.stringify(transactions));
    calculateForecast();
  }, [transactions, forecastMonths]);

  // Следим за прокруткой для отображения кнопки "Наверх" (Практика 5)
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Расчет текущего баланса
  const currentBalance = useMemo(() => {
    return transactions.reduce((acc, curr) => {
      return curr.type === 'income' ? acc + curr.amount : acc - curr.amount;
    }, 0);
  }, [transactions]);

  // Обработка отправки формы с валидацией (Практика 10)
  const handleAddTransaction = (e) => {
    e.preventDefault();
    
    // Проверка суммы
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setValidationError('Сумма транзакции должна быть положительным числом.');
      return;
    }

    // Проверка категории
    if (!category) {
      setValidationError('Выберите категорию из предложенного списка.');
      return;
    }

    setValidationError('');

    const newTx = {
      id: Date.now(),
      amount: parsedAmount,
      type,
      category,
      description: description.trim() || 'Без описания',
      date
    };

    setTransactions([newTx, ...transactions]);
    
    // Сброс полей формы
    setAmount('');
    setDescription('');
    setCategory('');
  };

  const handleDelete = (id) => {
    if (confirm('Вы действительно хотите удалить эту запись?')) {
      setTransactions(transactions.filter(tx => tx.id !== id));
    }
  };

  // Простейший алгоритм линейного прогнозирования накоплений
  const calculateForecast = () => {
    if (transactions.length === 0) return;

    // Рассчитываем среднемесячные показатели
    const totalIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    
    // Принимаем условно весь период за 1 месяц, если данных мало, либо делим пропорционально времени
    const monthlyIncome = totalIncome;
    const monthlyExpense = totalExpense;
    const netSavings = monthlyIncome - monthlyExpense;

    const points = [];
    let rollingBalance = currentBalance;

    for (let i = 1; i <= forecastMonths; i++) {
      rollingBalance += netSavings;
      points.add({
        period: `Месяц ${i}`,
        balance: Math.round(rollingBalance)
      });
    }

    setForecastData({
      monthlyIncome,
      monthlyExpense,
      netSavings,
      points
    });
  };

  return (
    <div className="min-h-screen flex flex-col justify-between">
      {/* Шапка сайта с адаптивным мобильным меню (Практика 4, 5) */}
      <header className="bg-emerald-700 text-white sticky top-0 z-50 shadow-md">
        <div className="container mx-auto px-4 py-3 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <i className="fa-solid fa-wallet text-2xl"></i>
            <span className="text-xl font-bold tracking-tight">FinControl</span>
          </div>
          
          {/* Десктопная навигация */}
          <nav className="hidden md:flex space-x-6 font-medium">
            <a href="#dashboard" className="hover:text-emerald-200 transition-colors">Панель управления</a>
            <a href="#forecast" className="hover:text-emerald-200 transition-colors">Аналитика и прогноз</a>
          </nav>

          {/* Мобильная кнопка меню (размер строго >= 44px) */}
          <button 
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="md:hidden w-11 h-11 flex items-center justify-center focus:outline-none"
            aria-label="Переключить меню"
          >
            <i className={`fa-solid ${isMenuOpen ? 'fa-xmark' : 'fa-bars'} text-xl`}></i>
          </button>
        </div>

        {/* Выпадающее меню мобильной версии */}
        {isMenuOpen && (
          <div className="md:hidden bg-emerald-800 border-t border-emerald-600 px-4 py-3 space-y-3">
            <a href="#dashboard" onClick={() => setIsMenuOpen(false)} className="block py-2 hover:text-emerald-200">Панель управления</a>
            <a href="#forecast" onClick={() => setIsMenuOpen(false)} className="block py-2 hover:text-emerald-200">Аналитика и прогноз</a>
          </div>
        )}
      </header>

      {/* Основной контент */}
      <main className="container mx-auto px-4 py-8 flex-grow space-y-8">
        
        {/* Информационные виджеты быстрого просмотра */}
        <section id="dashboard" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 font-medium uppercase">Текущий баланс</p>
              <h3 className={`text-2xl font-bold mt-1 ${currentBalance >= 0 ? 'text-gray-800' : 'text-red-600'}`}>
                {currentBalance.toLocaleString()} ₽
              </h3>
            </div>
            <div className="p-3 bg-emerald-100 text-emerald-700 rounded-full">
              <i className="fa-solid fa-scale-balanced text-xl"></i>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 font-medium uppercase">Всего доходов</p>
              <h3 className="text-2xl font-bold mt-1 text-emerald-600">
                {transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0).toLocaleString()} ₽
              </h3>
            </div>
            <div className="p-3 bg-green-100 text-green-700 rounded-full">
              <i className="fa-solid fa-arrow-trend-up text-xl"></i>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 font-medium uppercase">Всего расходов</p>
              <h3 className="text-2xl font-bold mt-1 text-rose-600">
                {transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0).toLocaleString()} ₽
              </h3>
            </div>
            <div className="p-3 bg-rose-100 text-rose-700 rounded-full">
              <i className="fa-solid fa-arrow-trend-down text-xl"></i>
            </div>
          </div>
        </section>

        {/* Рабочая область: Форма ввода и История транзакций */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Столбец с формой */}
          <div className="lg:col-span-1">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 sticky top-20">
              <h2 className="text-lg font-bold mb-4 text-gray-800 border-b pb-2">Добавить операцию</h2>
              
              {/* Показ ошибок валидации */}
              {validationError && (
                <div className="bg-rose-50 border-l-4 border-rose-500 p-3 mb-4 rounded text-sm text-rose-700 flex items-center space-x-2">
                  <i className="fa-solid fa-circle-exclamation"></i>
                  <span>{validationError}</span>
                </div>
              )}

              <form onSubmit={handleAddTransaction} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-1">Сумма (₽) *</label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Например, 500"
                    className="w-full border border-gray-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-shadow"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-1">Тип операции</label>
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => { setType('expense'); setCategory(''); }}
                      className={`flex-1 py-2 rounded-lg font-medium border text-center transition-all ${type === 'expense' ? 'bg-rose-50 border-rose-500 text-rose-700' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                    >
                      Расход
                    </button>
                    <button
                      type="button"
                      onClick={() => { setType('income'); setCategory(''); }}
                      className={`flex-1 py-2 rounded-lg font-medium border text-center transition-all ${type === 'income' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                    >
                      Доход
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-1">Категория *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                  >
                    <option value="">Выберите категорию</option>
                    {categories[type].map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-1">Описание</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Например, Продукты домой"
                    className="w-full border border-gray-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-1">Дата</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2 px-4 rounded-lg transition-colors shadow-sm focus:ring-2 focus:ring-emerald-300"
                >
                  Внести в реестр
                </button>
              </form>
            </div>
          </div>

          {/* Столбец со списком */}
          <div className="lg:col-span-2">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 min-h-[400px]">
              <h2 className="text-lg font-bold mb-4 text-gray-800 border-b pb-2">История финансовых операций</h2>
              
              {transactions.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <i className="fa-solid fa-folder-open text-4xl mb-2 block"></i>
                  <span>Список пуст. Добавьте вашу первую операцию.</span>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto pr-1">
                  {transactions.map(tx => (
                    <div key={tx.id} className="py-3 flex items-center justify-between hover:bg-gray-50 px-2 rounded-lg transition-colors">
                      <div className="flex items-center space-x-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm ${tx.type === 'income' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          <i className={`fa-solid ${tx.type === 'income' ? 'fa-circle-plus' : 'fa-circle-minus'}`}></i>
                        </div>
                        <div>
                          <p className="font-semibold text-gray-800">{tx.category}</p>
                          <p className="text-xs text-gray-400">{tx.date} • {tx.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <span className={`font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {tx.type === 'income' ? '+' : '-'}{tx.amount.toLocaleString()} ₽
                        </span>
                        {/* Кнопка удаления (размер >= 44px для тач-скринов) */}
                        <button
                          onClick={() => handleDelete(tx.id)}
                          className="w-11 h-11 text-gray-400 hover:text-rose-600 transition-colors flex items-center justify-center"
                          title="Удалить операцию"
                        >
                          <i className="fa-regular fa-trash-can"></i>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Раздел предиктивного прогнозирования накоплений (Аналитический модуль) */}
        <section id="forecast" className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b pb-4 mb-6 gap-4">
            <div>
              <h2 className="text-xl font-bold text-gray-800">Предиктивный прогноз накоплений</h2>
              <p className="text-sm text-gray-400 mt-1">Оценка динамики изменения активов на основе математического ожидания текущих трат</p>
            </div>
            
            <div className="flex items-center space-x-2 bg-gray-50 p-1.5 rounded-lg border">
              <span className="text-xs text-gray-500 font-semibold px-2">Период:</span>
              {[3, 6, 12].map(m => (
                <button
                  key={m}
                  onClick={() => setMonths(m)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${forecastMonths === m ? 'bg-emerald-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  {m} мес.
                </button>
              ))}
            </div>
          </div>

          {forecastData ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
              {/* Статистическая справка */}
              <div className="space-y-4 lg:col-span-1">
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <span className="text-xs text-gray-400 font-bold uppercase">Интенсивность сбережений</span>
                  <p className={`text-xl font-extrabold mt-1 ${forecastData.netSavings >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {forecastData.netSavings >= 0 ? '+' : ''}{forecastData.netSavings.toLocaleString()} ₽/мес.
                  </p>
                  <span className="text-xs text-gray-400 mt-1 block">Разница между средним доходом и расходом.</span>
                </div>

                <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100">
                  <h4 className="font-bold text-sm">Интерпретация аналитики</h4>
                  <p className="text-xs mt-1 leading-relaxed">
                    {forecastData.netSavings > 0 
                      ? `При сохранении текущей финансовой модели ваши активы через ${forecastMonths} месяцев увеличатся на ${(forecastData.netSavings * forecastMonths).toLocaleString()} ₽.` 
                      : 'Внимание! Ваши расходы превышают доходы. Линейный прогноз указывает на постепенное сокращение ваших резервных накоплений.'}
                  </p>
                </div>
              </div>

              {/* Столбчатая визуализация прогноза (Вместо тяжелых библиотек - чистое CSS реактивное построение) */}
              <div className="lg:col-span-2 bg-gray-50 p-6 rounded-xl border flex flex-col justify-end min-h-[250px]">
                <div className="flex items-end justify-between h-40 w-full px-4 border-b border-gray-200">
                  {forecastData.points.map((pt, idx) => {
                    // Рассчитываем процентную высоту столбца относительно максимального баланса
                    const maxVal = Math.max(...forecastData.points.map(p => p.balance), currentBalance, 1);
                    const minVal = Math.min(...forecastData.points.map(p => p.balance), currentBalance, 0);
                    const normalizedHeight = ((pt.balance - minVal) / (maxVal - minVal)) * 100;
                    
                    return (
                      <div key={idx} className="flex flex-col items-center flex-grow group">
                        <span className="text-[10px] font-bold text-emerald-700 opacity-0 group-hover:opacity-100 transition-opacity mb-1">
                          {pt.balance.toLocaleString()} ₽
                        </span>
                        <div 
                          style={{ height: `${Math.max(normalizedHeight, 5)}%` }} 
                          className="w-8 md:w-12 bg-emerald-500 rounded-t-md hover:bg-emerald-600 transition-all duration-300 shadow-sm"
                        ></div>
                        <span className="text-[10px] text-gray-400 font-semibold mt-2">{pt.period}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400">Недостаточно данных для построения аналитической модели.</div>
          )}
        </section>
      </main>

      {/* Подвал */}
      <footer className="bg-gray-800 text-gray-400 text-xs py-6 border-t border-gray-700">
        <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <p>© 2026 Разработано в рамках дипломной работы по программе ДПО.</p>
          <div className="flex space-x-4">
            <a href="#" className="hover:text-white transition-colors">Политика безопасности</a>
            <a href="#" className="hover:text-white transition-colors">Исходный код</a>
          </div>
        </div>
      </footer>

      {/* Кнопка возврата к началу страницы (Практика 5) */}
      {showScrollTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-6 w-12 h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all duration-300 focus:outline-none hover:scale-110"
          aria-label="Наверх"
        >
          <i className="fa-solid fa-arrow-up text-lg"></i>
        </button>
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);