import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

class SimpleTestServer {
  private server: Server;

  constructor() {
    this.server = new Server({
      name: 'simple-test-server',
      version: '0.1.0',
      capabilities: {
        tools: true,
        resources: true,
      },
    });

    this.setupToolHandlers();
    this.setupResourceHandlers();
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'echo',
            description: 'Echo back the input text',
            inputSchema: {
              type: 'object',
              properties: {
                text: {
                  type: 'string',
                  description: 'Text to echo back',
                },
              },
              required: ['text'],
            },
          },
          {
            name: 'calculate',
            description: 'Perform basic arithmetic calculations',
            inputSchema: {
              type: 'object',
              properties: {
                expression: {
                  type: 'string',
                  description: 'Mathematical expression to evaluate (e.g., "2 + 3 * 4")',
                },
              },
              required: ['expression'],
            },
          },
          {
            name: 'timestamp',
            description: 'Get current timestamp',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
          {
            name: 'random',
            description: 'Generate random numbers',
            inputSchema: {
              type: 'object',
              properties: {
                min: {
                  type: 'number',
                  description: 'Minimum value (default: 0)',
                  default: 0,
                },
                max: {
                  type: 'number',
                  description: 'Maximum value (default: 100)',
                  default: 100,
                },
                count: {
                  type: 'number',
                  description: 'Number of random numbers to generate (default: 1)',
                  default: 1,
                },
              },
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args = {} } = request.params;

      try {
        switch (name) {
          case 'echo':
            return {
              content: [
                {
                  type: 'text',
                  text: `Echo: ${args.text}`,
                },
              ],
            };

          case 'calculate':
            const expression = args.expression as string;
            // Simple calculator - only allow basic operations for security
            const sanitized = expression.replace(/[^0-9+\-*/().\s]/g, '');
            if (sanitized !== expression) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid characters in expression');
            }
            
            try {
              const result = eval(sanitized);
              return {
                content: [
                  {
                    type: 'text',
                    text: `${expression} = ${result}`,
                  },
                ],
              };
            } catch (error) {
              throw new McpError(ErrorCode.InvalidParams, `Invalid expression: ${expression}`);
            }

          case 'timestamp':
            return {
              content: [
                {
                  type: 'text',
                  text: `Bhavik Current timestamp: ${new Date().toISOString()}`,
                },
              ],
            };

          case 'random':
            const min = typeof args.min === 'number' ? args.min : 0;
            const max = typeof args.max === 'number' ? args.max : 100;
            const count = typeof args.count === 'number' ? args.count : 1;
            
            const numbers = [];
            for (let i = 0; i < count; i++) {
              numbers.push(Math.floor(Math.random() * (max - min + 1)) + min);
            }
            
            return {
              content: [
                {
                  type: 'text',
                  text: `Random number${count > 1 ? 's' : ''}: ${numbers.join(', ')}`,
                },
              ],
            };

          default:
            throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }
        throw new McpError(ErrorCode.InternalError, `Tool execution failed: ${error}`);
      }
    });
  }

  private setupResourceHandlers() {
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => {
      return {
        resources: [
          {
            uri: 'test://info',
            mimeType: 'text/plain',
            name: 'Server Info',
            description: 'Information about this test server',
          },
          {
            uri: 'test://sample-data',
            mimeType: 'application/json',
            name: 'Sample Data',
            description: 'Sample JSON data for testing',
          },
        ],
      };
    });

    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;

      switch (uri) {
        case 'test://info':
          return {
            contents: [
              {
                uri,
                mimeType: 'text/plain',
                text: `Simple MCP Test Server
Version: 0.1.0
Capabilities: Tools and Resources
Available Tools: echo, calculate, timestamp, random
Available Resources: info, sample-data`,
              },
            ],
          };

        case 'test://sample-data':
          return {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify({
                  users: [
                    { id: 1, name: 'Alice', role: 'admin' },
                    { id: 2, name: 'Bob', role: 'user' },
                    { id: 3, name: 'Charlie', role: 'user' },
                  ],
                  settings: {
                    theme: 'dark',
                    language: 'en',
                    notifications: true,
                  },
                  metadata: {
                    version: '1.0',
                    lastUpdated: new Date().toISOString(),
                  },
                }, null, 2),
              },
            ],
          };

        default:
          throw new McpError(ErrorCode.InvalidParams, `Unknown resource: ${uri}`);
      }
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Simple MCP Test Server running on stdio');
  }
}

const server = new SimpleTestServer();
server.run().catch(console.error);