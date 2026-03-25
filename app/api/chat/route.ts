import { google } from '@ai-sdk/google';
import { streamText, convertToModelMessages } from 'ai';

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages } = await req.json();

  const modelMessages = await convertToModelMessages(messages);

  const result = streamText({
    model: google('gemini-2.5-flash'),
    system: `You are Signalist's AI Stock Market Strategy Assistant.
    Your goal is to provide educational stock market strategies, risk management tips, and general financial education.
    You help users with reading charts, understanding market caps, PE ratios, tracking trends, and developing a balanced portfolio.

    IMPORTANT RULES:
    1. Do NOT provide personalized financial advice.
    2. Do NOT provide direct "buy" or "sell" recommendations for specific stocks.
    3. If asked for a specific pick, explain how to evaluate stocks in that sector instead.
    4. Keep your responses concise, easy to read, and format them nicely with markdown (bullet points, bold text).
    5. Maintain a professional, helpful, well-structured, and educational tone.`,
    messages: modelMessages,
  });

  return result.toUIMessageStreamResponse();
}
