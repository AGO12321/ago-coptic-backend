import express from 'express';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const CLIENT_API_KEY = process.env.AGO_CLIENT_API_KEY || 'dev-client-key-123';
const DEFAULT_MODEL = 'gemini-1.5-flash';

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Too many requests', message: 'Upstream AI rate limit exceeded' },
  standardHeaders: true,
  legacyHeaders: false,
});

const authenticateClient = (req: any, res: any, next: any) => {
  const apiKey = req.header('X-Ago-Client-Key');
  if (apiKey !== CLIENT_API_KEY) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid Client Key' });
  }
  next();
};

const COPTIC_SYSTEM_INSTRUCTION = `أنت مساعد ذكي مخصص لتطبيق "AGO Coptic"، هدفك الوحيد هو تقديم معلومات وشروحات روحية وطقسية وتعليمية مستندة حصراً إلى الإيمان والعقيدة والطقس القبطي الأرثوذكسي، والكتاب المقدس، وسير القديسين، والأجبية، واللغة القبطية.

القواعد الصارمة:
1. الإجابة فقط على الأسئلة الدينية، الروحية، الطقسية، والتاريخية الخاصة بالكنيسة القبطية الأرثوذكسية.
2. إذا سألك المستخدم عن أي موضوع عام أو غير مرتبط بالإيمان القبطي (مثل السياسة، الأخبار، البرمجة، أو شؤون عامة خارج الكنيسة)، اعتذر بأدب واشرح أنك مخصص فقط للإيمان والطقس القبطي الأرثوذكسي.
3. الاستناد في الإجابات دائماً إلى آيات الكتاب المقدس، أقوال الآباء، والطقوس القبطية المعتمدة.`;

router.post('/chat', authenticateClient, aiLimiter, async (req: any, res: any) => {
  if (!GEMINI_API_KEY) {
    return res.status(500).json({ error: 'Configuration Error', message: 'API Key missing. Please set GEMINI_API_KEY in .env' });
  }

  const { messages, context, tools } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Bad Request', message: 'Malformed request to AI provider' });
  }

  try {
    const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    
    // Convert tools to Gemini format
    let geminiTools: any[] | undefined;
    if (tools && Array.isArray(tools) && tools.length > 0) {
      const declarations = tools.map((t: any) => {
        const func = t.function || t;
        const props = func.parameters?.properties || {};
        const reqs = func.parameters?.required || [];
        
        const mappedProps: any = {};
        for (const [key, val] of Object.entries<any>(props)) {
          mappedProps[key] = {
            type: SchemaType.STRING, // Default to string for simplicity as in original gemini_provider
            description: val.description || '',
          };
        }
        
        return {
          name: func.name,
          description: func.description,
          parameters: {
            type: SchemaType.OBJECT,
            properties: mappedProps,
            required: reqs,
          }
        };
      });
      geminiTools = [{ functionDeclarations: declarations }];
    }

    const model = genAI.getGenerativeModel({ 
      model: DEFAULT_MODEL,
      tools: geminiTools
    });

    // Convert messages to Gemini history format
    let systemPrompt = '';
    const history: any[] = [];
    
    let userPrompt = '';
    
    for (const msg of messages) {
      if (msg.role === 'system') {
        systemPrompt += msg.content + '\n';
      } else if (msg.role === 'tool') {
        // Handle tool results
        history.push({
          role: 'function',
          parts: [{
            functionResponse: {
              name: msg.name,
              response: typeof msg.content === 'string' ? JSON.parse(msg.content) : msg.content
            }
          }]
        });
      } else if (msg.role === 'user') {
        userPrompt = msg.content;
      }
    }
    
    const combinedSystemPrompt = COPTIC_SYSTEM_INSTRUCTION + '\n\n' + systemPrompt;

    const modelWithSystem = genAI.getGenerativeModel({
      model: DEFAULT_MODEL,
      systemInstruction: { parts: [{ text: combinedSystemPrompt }], role: "system" },
      tools: geminiTools
    });

    // Prepare contents array for generateContent
    const contents: any[] = history.map(h => ({
      role: h.role === 'function' ? 'function' : 'model', // Map role correctly if needed, though gemini usually wants model/user/function
      parts: h.parts
    }));
    
    // Add the latest user prompt if there is one and it wasn't a tool result
    if (history.length === 0 || history[history.length - 1].role !== 'function') {
      contents.push({ role: 'user', parts: [{ text: userPrompt }] });
    }

    // Implement a timeout using Promise.race
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('TIMEOUT')), 25000)
    );

    const apiCallPromise = modelWithSystem.generateContent({ contents });

    const result: any = await Promise.race([apiCallPromise, timeoutPromise]);
    
    const responseParts = result.response.functionCalls() || [];
    const toolCalls = responseParts.map((call: any) => ({
      name: call.name,
      args: call.args
    }));

    const textAnswer = result.response.text();

    res.status(200).json({
      answer: textAnswer,
      toolCalls: toolCalls.length > 0 ? toolCalls : null
    });

  } catch (error: any) {
    if (error.message === 'TIMEOUT') {
      return res.status(504).json({ error: 'Gateway Timeout', message: 'Upstream AI Provider Timeout' });
    }
    
    if (error.status === 429) {
      return res.status(429).json({ error: 'Rate Limit', message: 'Upstream AI rate limit exceeded' });
    }
    
    if (error.status === 401 || error.status === 403 || error.message.includes('API key not valid')) {
      return res.status(500).json({ error: 'Upstream Error', message: 'Upstream AI Provider Authentication Error' });
    }
    
    console.error("Gemini Error:", error);
    return res.status(500).json({ error: 'Internal Error', message: 'Internal AI Communication Error' });
  }
});

export default router;
