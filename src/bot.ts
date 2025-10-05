import { Telegraf, Markup } from 'telegraf';
import dotenv from 'dotenv';
import { User } from './db/models';
import PhoneChat from './db/models';
dotenv.config();

const bot = new Telegraf(process.env.BOT_TOKEN!);

// Store user data temporarily (in production, use a database)
const userSessions = new Map();

// User data structure
const initUserData = (chatId: number) => ({
  chatId,
  step: 'start',
  fullName: '',
  age: '',
  phoneNumber: '',
  nationality: '',
  preferredCountry: '',
  educationLevel: '',
  createdAt: new Date().toISOString()
});

// Start command
bot.start(async (ctx) => {
  const chatId = ctx.chat.id.toString();
  const firstName = ctx.from.first_name || '';

  try {
    // Check if user already exists in database
    const existingUser = await User.findOne({ telegramChatId: chatId });

    if (existingUser) {
      // User exists - show continue button
      await ctx.reply(
        `👋 Welcome back, ${firstName}! 

You're already registered with us.

Click Continue to proceed:`,
        Markup.inlineKeyboard([
          [Markup.button.callback('▶️ Continue', 'continue')]
        ])
      );
    } else {
      // New user - start registration
      userSessions.set(parseInt(chatId), initUserData(parseInt(chatId)));

      await ctx.reply(
        `🎉 Welcome ${firstName}! 

I'm here to help you with your registration process. I'll need to collect some information from you.

Let's get started! 

📝 Please enter your full name:`,
        { parse_mode: 'HTML' }
      );

      // Update session step
      const userData = userSessions.get(parseInt(chatId));
      userData.step = 'fullName';
    }
  } catch (error) {
    console.error('Database error:', error);
    await ctx.reply('❌ Sorry, there was an error. Please try again later or contact support.');
  }
});

// Handle continue button callback
bot.action('continue', async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply('✅ Great! You can now proceed with the main functionality of the bot.');
  // Add your main bot functionality here
});

// Handle text messages based on current step
bot.on('text', async (ctx) => {
  const chatId = ctx.chat.id;
  const text = ctx.message.text;
  const userData = userSessions.get(chatId);

  if (!userData) {
    return ctx.reply('Please start the bot first by typing /start');
  }

  switch (userData.step) {
    case 'fullName':
      userData.fullName = text;
      userData.step = 'age';
      await ctx.reply('✅ Great! Now please enter your age:');
      break;

    case 'age':
      const age = parseInt(text);
      if (isNaN(age) || age < 1 || age > 120) {
        return ctx.reply('❌ Please enter a valid age (number between 1-120):');
      }
      userData.age = age;
      
      // Check if we already have phone number from Telegram
      if (userData.phoneNumber) {
        userData.step = 'nationality';
        await ctx.reply(
          '📱 I already have your phone number from Telegram.\n\n🌍 Please select your nationality:',
          Markup.keyboard([
            ['🇪🇹 Ethiopian'],
            ['🌍 Other African']
          ]).oneTime().resize()
        );
      } else {
        userData.step = 'phoneNumber';
        await ctx.reply(
          '📱 Please share your phone number:',
          Markup.keyboard([
            [Markup.button.contactRequest('📱 Share Phone Number')]
          ]).oneTime().resize()
        );
      }
      break;

    case 'phoneNumber':
      // Validate phone number format (basic validation)
      const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/;
      if (!phoneRegex.test(text)) {
        return ctx.reply('❌ Please enter a valid phone number (e.g., +1234567890):');
      }
      userData.phoneNumber = text;
      userData.step = 'nationality';
      await ctx.reply(
        '🌍 Please select your nationality:',
        Markup.keyboard([
          ['🇪🇹 Ethiopian'],
          ['🌍 Other African']
        ]).oneTime().resize()
      );
      break;

    case 'nationality':
      if (text === '🇪🇹 Ethiopian' || text === 'Ethiopian') {
        userData.nationality = 'Ethiopian';
      } else if (text === '🌍 Other African' || text === 'Other African') {
        userData.nationality = 'Other African';
      } else {
        return ctx.reply(
          '❌ Please select from the available options:',
          Markup.keyboard([
            ['🇪🇹 Ethiopian'],
            ['🌍 Other African']
          ]).oneTime().resize()
        );
      }
      
      userData.step = 'preferredCountry';
      await ctx.reply(
        '🌎 Please select your preferred country:\n\n⚠️ Currently only USA is available:',
        Markup.keyboard([
          ['🇺🇸 USA'],
          ['🇦🇹 Austria (Coming Soon)'],
          ['🇩🇪 Germany (Coming Soon)'],
          ['🇦🇪 UAE (Coming Soon)'],
          ['🇨🇦 Canada (Coming Soon)']
        ]).oneTime().resize()
      );
      break;

    case 'preferredCountry':
      if (text === '🇺🇸 USA' || text === 'USA') {
        userData.preferredCountry = 'USA';
      } else {
        return ctx.reply(
          '❌ Sorry, currently only USA is available. Please select USA:',
          Markup.keyboard([
            ['🇺🇸 USA']
          ]).oneTime().resize()
        );
      }
      
      userData.step = 'educationLevel';
      await ctx.reply(
        '🎓 Please select your education level:',
        Markup.keyboard([
          ['🏫 High School', '📜 Diploma'],
          ['🎓 Bachelor', '🎓 Master'],
          ['👨‍🎓 PhD', '📚 Other']
        ]).oneTime().resize()
      );
      break;

    case 'educationLevel':
      const educationOptions = {
        '🏫 High School': 'High School',
        'High School': 'High School',
        '📜 Diploma': 'Diploma',
        'Diploma': 'Diploma',
        '🎓 Bachelor': 'Bachelor',
        'Bachelor': 'Bachelor',
        '🎓 Master': 'Master',
        'Master': 'Master',
        '👨‍🎓 PhD': 'PhD',
        'PhD': 'PhD',
        '📚 Other': 'Other',
        'Other': 'Other'
      };

      if (!(text in educationOptions)) {
        return ctx.reply(
          '❌ Please select from the available education levels:',
          Markup.keyboard([
            ['🏫 High School', '📜 Diploma'],
            ['🎓 Bachelor', '🎓 Master'],
            ['👨‍🎓 PhD', '📚 Other']
          ]).oneTime().resize()
        );
      }

      userData.educationLevel = educationOptions[text as keyof typeof educationOptions];
      userData.step = 'completed';
      
      try {
        // Save user data to database
        const newUser = new User({
          telegramChatId: userData.chatId.toString(),
          fullName: userData.fullName,
          age: userData.age,
          phoneNumber: userData.phoneNumber,
          nationality: userData.nationality,
          preferredCountry: userData.preferredCountry,
          educationLevel: userData.educationLevel
        });

        const newPhoneChat = new PhoneChat({
          phoneNumber: userData.phoneNumber,
          chatId: userData.chatId.toString()
        });


        await newUser.save();
        await newPhoneChat.save();
        // Registration completed - show summary with continue button
        await ctx.reply(
          `✅ Registration completed successfully! 

📋 Here's your information:
👤 Name: ${userData.fullName}
🎂 Age: ${userData.age}
📱 Phone: ${userData.phoneNumber}
🌍 Nationality: ${userData.nationality}
🌎 Preferred Country: ${userData.preferredCountry}
🎓 Education: ${userData.educationLevel}

Thank you for registering! Click Continue to proceed:`,
          {
            reply_markup: {
              remove_keyboard: true,
              inline_keyboard: [[{
                text: '▶️ Continue',
                callback_data: 'continue'
              }]]
            }
          }
        );

        // Console log the complete user data
        console.log('=== NEW USER REGISTRATION ===');
        console.log('Chat ID:', userData.chatId);
        console.log('Full Name:', userData.fullName);
        console.log('Age:', userData.age);
        console.log('Phone Number:', userData.phoneNumber);
        console.log('Nationality:', userData.nationality);
        console.log('Preferred Country:', userData.preferredCountry);
        console.log('Education Level:', userData.educationLevel);
        console.log('Registration Date:', userData.createdAt);
        console.log('Saved to database successfully!');
        console.log('==============================');

        // Clean up session
        userSessions.delete(chatId);

      } catch (error) {
        console.error('Database save error:', error);
        await ctx.reply(
          '❌ Registration data collected but there was an error saving to database. Please contact support.',
          Markup.removeKeyboard()
        );
        
        // Console log even if database save fails
        console.log('=== USER REGISTRATION (DB SAVE FAILED) ===');
        console.log('Chat ID:', userData.chatId);
        console.log('Full Name:', userData.fullName);
        console.log('Age:', userData.age);
        console.log('Phone Number:', userData.phoneNumber);
        console.log('Nationality:', userData.nationality);
        console.log('Preferred Country:', userData.preferredCountry);
        console.log('Education Level:', userData.educationLevel);
        console.log('Registration Date:', userData.createdAt);
        console.log('Database Error:', error);
        console.log('==========================================');
      }
      break;

    default:
      await ctx.reply('Something went wrong. Please restart by typing /start');
  }
});

// Handle contact sharing (phone number)
bot.on('contact', async (ctx) => {
  const chatId = ctx.chat.id;
  const userData = userSessions.get(chatId);
  
  if (!userData || userData.step !== 'phoneNumber') {
    return ctx.reply('Please follow the registration steps. Type /start to begin.');
  }

  userData.phoneNumber = ctx.message.contact.phone_number;
  userData.step = 'nationality';
  
  await ctx.reply(
    '✅ Phone number received!\n\n🌍 Please select your nationality:',
    Markup.keyboard([
      ['🇪🇹 Ethiopian'],
      ['🌍 Other African']
    ]).oneTime().resize()
  );
});

// Help command
bot.help((ctx) => {
  ctx.reply('Use /start to begin the registration process.');
});

// Error handling
bot.catch((err, ctx) => {
  console.error('Bot error:', err);
  ctx.reply('An error occurred. Please try again or contact support.');
});

export default bot;