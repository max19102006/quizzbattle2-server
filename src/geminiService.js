const { GoogleGenerativeAI } = require("@google/generative-ai");
require("dotenv").config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// L'IA génère la bonne réponse à une question
async function getAnswer(question) {
  try {
    const prompt = `Tu es un juge de jeu de quiz. 
Réponds à cette question de façon courte et précise (max 10 mots) :
"${question}"
Donne uniquement la réponse, rien d'autre.`;

    const result = await model.generateContent(prompt);
    return result.response.text().trim();
  } catch (error) {
    console.error("Gemini getAnswer error:", error);
    return null;
  }
}

// L'IA compare la réponse du joueur avec la bonne réponse
async function validateAnswer(question, correctAnswer, playerAnswer) {
  try {
    const prompt = `Tu es un juge de jeu de quiz.
Question : "${question}"
Bonne réponse : "${correctAnswer}"
Réponse du joueur : "${playerAnswer}"

Est-ce que la réponse du joueur est correcte ? 
Réponds uniquement par JSON : {"correct": true} ou {"correct": false}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    const clean = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);
    return parsed.correct;
  } catch (error) {
    console.error("Gemini validateAnswer error:", error);
    return simpleCompare(correctAnswer, playerAnswer);
  }
}

// Fallback si l'IA est indisponible
function simpleCompare(correctAnswer, playerAnswer) {
  const a = correctAnswer.toLowerCase().trim();
  const b = playerAnswer.toLowerCase().trim();
  return a.includes(b) || b.includes(a);
}

module.exports = { getAnswer, validateAnswer };