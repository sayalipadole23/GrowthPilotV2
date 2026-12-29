const OpenAI = require('openai');
const AIConversation = require('../models/AIConversation');
const env = require('../config/env');
const { GROWTHPILOT_SYSTEM_PROMPT, getGroundedFallbackReply } = require('../config/aiKnowledge');

let openaiClient = null;
if (env.OPENAI_API_KEY) {
  openaiClient = new OpenAI({ apiKey: env.OPENAI_API_KEY });
}

exports.getConversation = async (req, res, next) => {
  try {
    let convo = await AIConversation.findOne({ userId: req.user._id }).sort({ updatedAt: -1 });
    if (!convo) {
      convo = await AIConversation.create({
        userId: req.user._id,
        title: 'GrowthPilot Help Chat',
        messages: [
          {
            role: 'assistant',
            source: 'grounded-kb',
            content: `Hi ${req.user.fullName.split(' ')[0]}! I'm **GrowthPilot AI** — your dedicated assistant for using and troubleshooting the **GROWTHPILOT** platform.\n\nAsk me anything about creating folders, uploading videos & creatives, sharing permissions, Monthly Projects, or fixing errors!`,
          },
        ],
      });
    }
    return res.json({
      success: true,
      conversation: convo,
      aiMode: openaiClient ? 'openai' : 'grounded-kb',
    });
  } catch (err) {
    next(err);
  }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const messageText = String(req.body.message || '').trim();
    if (!messageText) {
      return res.status(400).json({ success: false, message: 'Please enter a message.' });
    }
    if (messageText.length > 1500) {
      return res.status(400).json({ success: false, message: 'Message must be 1500 characters or fewer.' });
    }

    let convo = await AIConversation.findOne({ userId: req.user._id }).sort({ updatedAt: -1 });
    if (!convo) {
      convo = await AIConversation.create({
        userId: req.user._id,
        title: messageText.slice(0, 50),
        messages: [],
      });
    }

    convo.messages.push({ role: 'user', content: messageText, source: 'grounded-kb' });

    let assistantReply = '';
    let replySource = 'grounded-kb';

    if (openaiClient) {
      try {
        const recentHistory = convo.messages.slice(-10).map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const completion = await openaiClient.chat.completions.create({
          model: env.OPENAI_MODEL,
          temperature: 0.3,
          max_tokens: 600,
          messages: [
            {
              role: 'system',
              content: `${GROWTHPILOT_SYSTEM_PROMPT}\n\nCurrent authenticated user context: Full Name="${req.user.fullName}", Role="${req.user.role}".`,
            },
            ...recentHistory,
          ],
        });

        assistantReply = completion.choices[0]?.message?.content?.trim() || '';
        replySource = 'openai';
      } catch (err) {
        console.warn('[AI] OpenAI call failed, using grounded KB fallback:', err.message);
      }
    }

    if (!assistantReply) {
      assistantReply = getGroundedFallbackReply(messageText, req.user.role);
      replySource = 'grounded-kb';
    }

    convo.messages.push({
      role: 'assistant',
      content: assistantReply,
      source: replySource,
    });

    // Keep conversation bounded
    if (convo.messages.length > 100) {
      convo.messages = convo.messages.slice(-100);
    }
    await convo.save();

    const lastMsg = convo.messages[convo.messages.length - 1];
    return res.json({
      success: true,
      reply: lastMsg,
      conversationId: convo._id,
      aiMode: replySource,
    });
  } catch (err) {
    next(err);
  }
};

exports.clearConversation = async (req, res, next) => {
  try {
    await AIConversation.deleteMany({ userId: req.user._id });
    const fresh = await AIConversation.create({
      userId: req.user._id,
      title: 'GrowthPilot Help Chat',
      messages: [
        {
          role: 'assistant',
          source: 'grounded-kb',
          content: `Conversation cleared! How can I help you navigate or troubleshoot **GROWTHPILOT** today?`,
        },
      ],
    });
    return res.json({ success: true, message: 'Conversation cleared.', conversation: fresh });
  } catch (err) {
    next(err);
  }
};
