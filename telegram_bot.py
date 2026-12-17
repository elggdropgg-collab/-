#!/usr/bin/env python3
"""
Telegram bot with LLM integration
"""
import os
import sys
import time
from telegram import Update
from telegram.ext import (
    Application,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

# Token from user
TOKEN = "8660404846:AAGFDtfQr071mBjKiIgZzNyRG5zL9sERezs"

# LLM configuration - using local Ollama
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "qwen3.5:9b-q4_K_M")  # Use available model
OLLAMA_API_URL = f"{OLLAMA_HOST}/api/chat"

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Start command"""
    await update.message.reply_text(
        "🤖 LLM Bot is ready!\n\n"
        "I'm powered by an LLM model and can answer your questions, "
        "write code, help with text analysis, and more.\n\n"
        "Try sending me a message to see it in action!"
    )

async def welcome(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Send welcome message to new users"""
    user = update.effective_user
    await update.message.reply_text(
        f"👋 Привет, {user.username or user.first_name}!\n"
        "Я твой LLM-ассистент. Напиши что-нибудь, и я отвечу!"
    )

async def call_llm(prompt: str) -> str:
    """Call local Ollama API with the user's prompt"""
    try:
        import requests
        headers = {
            "Content-Type": "application/json",
        }
        
        payload = {
            "model": OLLAMA_MODEL,
            "messages": [
                {"role": "system", "content": "Ты полезный и дружелюбный помощник. Отвечай на русском языке. Давай чёткие, краткие и точные ответы."},
                {"role": "user", "content": prompt}
            ],
            "stream": False,
            "options": {
                "temperature": 0.7,
                "num_predict": 1024,
            }
        }
        
        response = requests.post(
            OLLAMA_API_URL,
            headers=headers,
            json=payload,
            timeout=120
        )
        if response.status_code != 200:
            print(f"Ollama error: {response.status_code}, {response.text[:500]}")
        result = response.json()
        return result.get("message", {}).get("content", "")
    except Exception as e:
        return f"⚠️ Ошибка LLM: {str(e)} (проверь, что Ollama запущен и модель {OLLAMA_MODEL} установлена)"

last_message_time = {}

async def echo(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle text messages with LLM"""
    user_message = update.message.text.strip()
    
    if not user_message:
        return
    
    # Rate limiting: max 1 message per second per user
    user_id = update.effective_user.id
    current_time = time.time()
    
    if user_id in last_message_time:
        time_diff = current_time - last_message_time[user_id]
        if time_diff < 1.0:
            return  # Rate limited
    
    last_message_time[user_id] = current_time
    
    response = await call_llm(user_message)
    if response:
        await update.message.reply_text(response)

def main():
    # Create the Application
    application = Application.builder().token(TOKEN).build()
    
    # Add handlers
    application.add_handler(CommandHandler("start", start))
    application.add_handler(CommandHandler("me", welcome))
    application.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, echo))
    
    # Start the Bot
    print("Bot starting...")
    application.run_polling(allowed_updates=Update.ALL_TYPES)

if __name__ == "__main__":
    main()
