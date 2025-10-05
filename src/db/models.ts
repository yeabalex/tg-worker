import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    telegramChatId: { 
      type: String, 
      required: true, 
      unique: true // each Telegram user only once
    },
  
    fullName: { type: String, trim: true },
    age: { type: Number, min: 0 },
    phoneNumber: String,
    email: { type: String, lowercase: true, trim: true },
    nationality: String,
    preferredCountry: String,
    educationLevel: {
      type: String,
      enum: ["High School", "Diploma", "Bachelor", "Master", "PhD", "Other"]
    },
  }, { timestamps: true });

  const phoneChatSchema = new mongoose.Schema(
    {
      phoneNumber: {
        type: String,
        required: true,
        unique: true, // ensures no duplicate phone numbers
        trim: true,
      },
      chatId: {
        type: String,
        required: true,
        trim: true,
      },
    },
    {
      timestamps: true, // optional: adds createdAt & updatedAt fields
    }
  );
  
  // Create a unique index explicitly (recommended)
  phoneChatSchema.index({ phoneNumber: 1 }, { unique: true });
  
  const PhoneChat = mongoose.model("PhoneChat", phoneChatSchema);
  
  export default PhoneChat;
  
  export const User = mongoose.model("User", userSchema);
  