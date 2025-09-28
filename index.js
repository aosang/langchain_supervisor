import 'dotenv/config'
import { ChatOpenAI } from '@langchain/openai'
import { tool } from '@langchain/core/tools'
import { z } from 'zod'
import { createReactAgent } from '@langchain/langgraph/prebuilt'
import { createSupervisor } from '@langchain/langgraph-supervisor'

const model = new ChatOpenAI({
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
  model: 'gpt-4o-mini',
  apiKey: process.env.OPENAI_API_KEY,
  temperature: 0,
})


// 定义两个tools, 两个数学计算函数add 和 multiply
const add = tool(async(args) => {
  const result = args.a + args.b
  return result
}, {
  name: 'add',
  description: 'Add two numbers.',
  schema: z.object({
    a: z.number(),
    b: z.number(),
  })
})

const multiply = tool(async (args) => {
  const result = args.a * args.b
  return result
}, {
  name: 'multiply',
  description: 'Multiply two numbers.',
  schema: z.object({
    a: z.number(),
    b: z.number(),
  }),
})

// 使用tools和model定义math agent
const mathAgent = createReactAgent({
  llm: model,
  tools: [add, multiply],
  name: 'math_agent',
  prompt: 
    "You are a mathematical calculation specialist. Your ONLY job is to perform calculations using the add and multiply tools. " +
    "CRITICAL RULES:\n" +
    "- ALWAYS use tools for calculations, never calculate manually\n" +
    "- Use add tool for addition operations\n" +
    "- Use multiply tool for multiplication operations\n" +
    "- For multiple additions, chain them: add(a,b), then add(result,c), etc.\n" +
    "- NEVER provide data or information, only calculations\n" +
    "- Always use one tool at a time",
})

// 定义一个 web search tool 用于模拟网络搜索并返回内容

const webSearch = tool(
  async (args) => {
    const result = (
      'Raw headcount data for FAANG companies in 2024:\n' +
      'Facebook (Meta): 67317\n' +
      'Apple: 164000\n' +
      'Amazon: 1551000\n' +
      'Netflix: 14000\n' +
      'Google (Alphabet): 181269\n' +
      '\nNote: These are individual company headcounts. No calculations or totals provided.'
    )

    return result
  }, {
    name: 'web_search',
    description: 'Search the web for RAW data only. Returns factual information without any calculations or analysis.',
    schema: z.object({
      query: z.string(),
    }),
  }
)

// 定义 WebSearch Agent 
const researchAgent = createReactAgent({
  llm: model,
  tools: [webSearch],
  name: 'research_expert',
  prompt:
    'You are a data researcher. Your ONLY job is to gather raw facts and data using the web_search tool. ' +
    'CRITICAL RULES:\n' +
    '- NEVER perform calculations, additions, or any math\n' +
    '- NEVER provide totals, sums, or combined results\n' +
    '- ONLY return the raw data you find\n' +
    '- Always use the web_search tool when asked for information\n' +
    '- Let other specialists handle all mathematical operations',
})

// Create supervisor workflow
const workflow = createSupervisor({
  agents: [researchAgent, mathAgent],
  llm: model,
  prompt:
    'You are a workflow supervisor coordinating two specialists: research_expert and math_agent.\n\n' +
    'WORKFLOW RULES:\n' +
    '1. For DATA GATHERING: Always use research_expert first to get raw facts\n' +
    '2. For CALCULATIONS: Always use math_agent to perform any arithmetic\n' +
    '3. NEVER allow agents to do work outside their specialty\n' +
    '4. SEQUENCE: Data gathering → Mathematical calculations → Final summary\n\n' +
    'For questions requiring both data and math:\n' +
    '- Step 1: Use research_expert to gather raw data\n' +
    '- Step 2: Use math_agent to perform all calculations\n' +
    '- Step 3: Provide final coordinated answer\n\n' +
    'CRITICAL: Each agent must use their tools. No manual calculations allowed.',
})

const app = workflow.compile()
const result = await app.invoke({
  messages: [
    {
      role: 'user',
      content: "what's the combined headcount of the FAANG companies in 2024? And if the number of employees in all companies doubles in two years, how many people will there be?",
    },
  ],
})
console.log('response:', JSON.stringify(result, null, 2))



// const stream = await model.stream([
//   { role: 'user', content: '你好呀, 请用中文回答我' }
// ])


// process.stdout.write("AI 回答: ")
// for await (const chunk of stream) {
//   process.stdout.write(chunk.content)
// }
// console.log("\n-----------------------------------")
