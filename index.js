require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');
const express = require('express');

// simple in-memory storage for user sessions
const sessions = new Map();

// question definitions depending on step and previous answers
// each option has text and a numeric code that contributes to result calculation
const questionFlow = [
  // step 0
  (answers) => ({
    text: '1. Какой у вас рост?',
    options: [
      { text: 'Выше 170 см', code: 1 },
      { text: '170 см и ниже', code: 2 },
    ],
  }),
  // step 1 - depends on answer0
  (answers) => {
    if (answers[0] === 1) {
      return {
        text: '2. Какое у вас телосложение?',
        options: [
          { text: 'Худощавое', code: 3 },
          { text: 'Мускулистое', code: 4 },
          { text: 'Полное', code: 5 },
        ],
      };
    } else {
      return {
        text: '2. Какая длина ваших волос?',
        options: [
          { text: 'Длинные', code: 6 },
          { text: 'Короткие', code: 7 },
          { text: 'Средние', code: 8 },
        ],
      };
    }
  },
  // step 2
  (answers) => {
    // branch again based on previous answers
    if (answers[0] === 1 && answers[1] === 3) {
      return {
        text: '3. Форма лица?',
        options: [
          { text: 'Овальное', code: 9 },
          { text: 'Квадратное', code: 10 },
        ],
      };
    }
    if (answers[0] === 1 && answers[1] === 4) {
      return {
        text: '3. Цвет глаз?',
        options: [
          { text: 'Светлые', code: 11 },
          { text: 'Темные', code: 12 },
        ],
      };
    }
    if (answers[0] === 1 && answers[1] === 5) {
      return {
        text: '3. Цвет кожи?',
        options: [
          { text: 'Светлая', code: 13 },
          { text: 'Темная', code: 14 },
        ],
      };
    }
    if (answers[0] !== 1 && answers[1] === 6) {
      return {
        text: '3. Цвет глаз?',
        options: [
          { text: 'Большие', code: 15 },
          { text: 'Маленькие', code: 16 },
        ],
      };
    }
    if (answers[0] !== 1 && answers[1] === 7) {
      return {
        text: '3. Тип фигуры?',
        options: [
          { text: 'Полная', code: 17 },
          { text: 'Стройная', code: 18 },
        ],
      };
    }
    if (answers[0] !== 1 && answers[1] === 8) {
      return {
        text: '3. Нос крупный?',
        options: [
          { text: 'Да', code: 19 },
          { text: 'Нет', code: 20 },
        ],
      };
    }
    // fallback generic question if somehow none of the above matched
    return {
      text: '3. Какой ещё вопрос?',
      options: [
        { text: 'Вариант 1', code: 21 },
        { text: 'Вариант 2', code: 22 },
      ],
    };
  },
  // step 3..8 simple generic questions, same for everyone; answers just add codes
  () => ({
    text: '4. Любите ли вы кофе?',
    options: [
      { text: 'Да', code: 23 },
      { text: 'Нет', code: 24 },
    ],
  }),
  () => ({
    text: '5. Любите ли вы читать?',
    options: [
      { text: 'Да', code: 25 },
      { text: 'Нет', code: 26 },
    ],
  }),
  () => ({
    text: '6. Любите ли вы спорт?',
    options: [
      { text: 'Да', code: 27 },
      { text: 'Нет', code: 28 },
    ],
  }),
  () => ({
    text: '7. Как часто вы путешествуете?',
    options: [
      { text: 'Часто', code: 29 },
      { text: 'Редко', code: 30 },
    ],
  }),
  () => ({
    text: '8. Нравится ли вам готовить?',
    options: [
      { text: 'Да', code: 31 },
      { text: 'Нет', code: 32 },
    ],
  }),
  () => ({
    text: '9. Любите ли вы музыку?',
    options: [
      { text: 'Да', code: 33 },
      { text: 'Нет', code: 34 },
    ],
  }),
];

// twelve possible results with names and links
const results = [
  { name: 'Типаж 1', link: 'https://example.com/type1' },
  { name: 'Типаж 2', link: 'https://example.com/type2' },
  { name: 'Типаж 3', link: 'https://example.com/type3' },
  { name: 'Типаж 4', link: 'https://example.com/type4' },
  { name: 'Типаж 5', link: 'https://example.com/type5' },
  { name: 'Типаж 6', link: 'https://example.com/type6' },
  { name: 'Типаж 7', link: 'https://example.com/type7' },
  { name: 'Типаж 8', link: 'https://example.com/type8' },
  { name: 'Типаж 9', link: 'https://example.com/type9' },
  { name: 'Типаж 10', link: 'https://example.com/type10' },
  { name: 'Типаж 11', link: 'https://example.com/type11' },
  { name: 'Типаж 12', link: 'https://example.com/type12' },
];

function calculateResult(answers) {
  const sum = answers.reduce((a, b) => a + b, 0);
  const idx = (sum % results.length);
  return results[idx];
}

function askQuestion(ctx) {
  const chatId = ctx.chat.id;
  const session = sessions.get(chatId);
  const step = session.answers.length;
  if (step >= questionFlow.length) {
    // finished 9 questions
    const res = calculateResult(session.answers);
    ctx.reply(`Ваш типаж: ${res.name}\nПодробности: ${res.link}`);
    sessions.delete(chatId);
    return;
  }
  const q = questionFlow[step](session.answers);
  const buttons = q.options.map(o => [Markup.button.callback(o.text, String(o.code))]);
  ctx.reply(q.text, Markup.inlineKeyboard(buttons));
}

if (!process.env.BOT_TOKEN) {
  console.error('Error: BOT_TOKEN environment variable is not set.');
  process.exit(1);
}

const bot = new Telegraf(process.env.BOT_TOKEN);

bot.start((ctx) => {
  sessions.set(ctx.chat.id, { answers: [] });
  ctx.reply('Привет! Давай начнем тест.');
  askQuestion(ctx);
});

bot.on('callback_query', (ctx) => {
  const chatId = ctx.chat.id;
  const session = sessions.get(chatId);
  if (!session) {
    ctx.reply('Пожалуйста, запустите бота командой /start.');
    return;
  }
  const code = parseInt(ctx.callbackQuery.data, 10);
  session.answers.push(code);
  ctx.answerCbQuery();
  askQuestion(ctx);
});

// global error handler to prevent crashes when messages can't be delivered
bot.catch((err) => {
  console.error('Telegram error', err);
});

bot.launch().then(() => {
  console.log('Bot started');
});

// express server for Render health check
const app = express();
app.get('/', (req, res) => res.send('OK'));
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server listening on ${port}`);
});

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));