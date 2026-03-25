'use client';

import { useChat } from '@ai-sdk/react';
import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot } from 'lucide-react';

function getMessageText(message: any): string {
  if (typeof message?.content === 'string') return message.content;

  if (Array.isArray(message?.parts)) {
    return message.parts
      .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
      .filter(Boolean)
      .join('\n');
  }

  return '';
}

export default function FinancialChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');

  const { messages, sendMessage, status } = useChat();
  const isLoading = status === 'submitted' || status === 'streaming';

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const value = inputValue.trim();
    if (!value || isLoading) return;

    setInputValue('');
    await sendMessage({ text: value });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {isOpen && (
        <div className="mb-4 flex flex-col w-[360px] sm:w-[400px] h-[520px] bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-5">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-800">
            <div className="flex items-center gap-2.5">
              <div className="bg-yellow-400/15 p-2 rounded-lg">
                <Bot className="w-5 h-5 text-yellow-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-100 text-sm">Signalist AI</h3>
                <p className="text-[10px] text-gray-500">Market Strategy Assistant</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-100 hover:bg-gray-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-900">
            {messages.length === 0 && (
              <div className="text-center text-sm text-gray-500 mt-8 space-y-3">
                <div className="w-12 h-12 bg-gray-800 border border-gray-700 rounded-full flex items-center justify-center mx-auto">
                  <Bot className="w-6 h-6 text-yellow-400/60" />
                </div>
                <p className="text-gray-400 leading-relaxed px-4">
                  Hi! I&apos;m your AI market assistant. Ask me about trading strategies, risk management, or how to analyze stocks.
                </p>
              </div>
            )}

            {messages.map((m: any) => (
              <div key={m.id} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-lg bg-gray-800 border border-gray-700 flex items-center justify-center shrink-0 mt-1">
                    <Bot className="w-3.5 h-3.5 text-yellow-400" />
                  </div>
                )}
                <div className={`rounded-xl px-3.5 py-2.5 text-sm max-w-[82%] leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-yellow-400 text-gray-900 font-medium rounded-br-sm'
                    : 'bg-gray-800 text-gray-300 border border-gray-700 rounded-bl-sm'
                }`}>
                  <span dangerouslySetInnerHTML={{
                      __html: getMessageText(m)
                        .replace(/\*\*(.*?)\*\*/g, '<strong class="text-gray-100 font-semibold">$1</strong>')
                        .replace(/\*(.*?)\*/g, '<em>$1</em>')
                        .replace(/\n/g, '<br/>')
                  }} />
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2.5 justify-start">
                <div className="w-7 h-7 rounded-lg bg-gray-800 border border-gray-700 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="w-3.5 h-3.5 text-yellow-400" />
                </div>
                <div className="rounded-xl px-4 py-3 text-sm bg-gray-800 border border-gray-700 rounded-bl-sm flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-yellow-400/60 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-yellow-400/60 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></span>
                  <span className="w-1.5 h-1.5 bg-yellow-400/60 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="px-3 py-3 bg-gray-800 border-t border-gray-700">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask about market strategies..."
                className="flex-1 h-10 px-3 rounded-lg bg-gray-900 border border-gray-700 text-sm text-gray-100 placeholder:text-gray-500 outline-none focus:border-yellow-400/50 transition-colors"
              />
              <button
                type="submit"
                disabled={isLoading || !inputValue.trim()}
                className="h-10 w-10 shrink-0 flex items-center justify-center rounded-lg bg-yellow-400 text-gray-900 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="h-14 w-14 rounded-full shadow-lg bg-yellow-400 text-gray-900 hover:bg-yellow-500 hover:scale-105 transition-all duration-200 flex items-center justify-center"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}
    </div>
  );
}
