import 'dotenv/config'
import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string)

// Single seam for all Gemini calls — swapping providers later means changing only this file.
export async function askGemini(prompt: string): Promise<string> {
  const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-flash-latest' })
  const result = await model.generateContent(prompt)
  return result.response.text()
}
