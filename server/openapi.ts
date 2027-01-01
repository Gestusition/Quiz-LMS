import { Router } from 'express';
import { z, type ZodType } from 'zod';
import { API_TEXTS, UPLOADS } from './api-texts';
import { route, type About } from './lib/route';

interface Layer {
  route?: { path: string; stack: { method: string; handle: { about?: About } }[] };
  handle: { stack?: Layer[] };
}
const schemaOf = (schema: ZodType) =>
  z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any', target: 'draft-2020-12' }) as {
    properties?: Record<string, object>;
    required?: string[];
    $schema?: string;
  };

const GROUPS: [RegExp, string][] = [
  [/^\/(my|search)\b/, 'My pages'],
  [/^\/(auth|session|me)\b/, 'Signing in'],
  [/^\/(people|people-picker|imports?|pictures)\b/, 'People'],
  [/^\/(school|faculties|departments|classes|terms|settings|activity|overview|backups)\b/, 'School'],
  [/\/(attendance|check-in|my-attendance)\b/, 'Attendance'],
  [/^\/(inbox|threads|posts)\b/, 'Messages'],
  [/^\/(assistant|chats|sources|passages)\b|\/sources\b/, 'Assistant'],
  [/shares\b|quiz-templates/, 'Sharing and templates'],
  [/questions|topics|pictures/, 'Questions'],
  [/^\/(work|attempts|submissions|to-grade)\b|\/work$/, 'Work and grading'],
  [/grade/, 'Grades'],
  [/^\/(courses|weeks|materials)\b/, 'Courses']
];

/** Reads the routes as they are mounted, and writes them down in the format of OpenAPI. */
export function describeApi(api: Router) {
  const paths: Record<string, Record<string, object>> = {};
  const walk = (layers: Layer[]) => {
    for (const layer of layers) {
      if (layer.handle.stack) walk(layer.handle.stack);
      if (!layer.route) continue;
      const path = layer.route.path.replace(/:(\w+)/g, '{$1}');
      for (const method of new Set(layer.route.stack.map(step => step.method))) {
        const about = Object.assign(
          {},
          ...layer.route.stack
            .filter(step => step.method === method && step.handle.about)
            .map(step => step.handle.about)
        ) as Partial<About>;
        const inside = (schema: ZodType | undefined, place: string) => {
          const shape = schema && schemaOf(schema);
          return Object.entries(shape?.properties ?? {}).map(([name, schema]) => ({
            name,
            in: place,
            required: place === 'path' || Boolean(shape?.required?.includes(name)),
            schema
          }));
        };
        const body = about.body && schemaOf(about.body);
        delete body?.$schema;
        const access = about.access ?? 'public';
        const name = `${method.toUpperCase()} ${path}`;
        const [summary = '', who] = API_TEXTS[name] ?? [];
        const upload = UPLOADS[name];
        const roles = {
          public: 'Everybody',
          'signed-in': 'Everybody who is signed in',
          student: 'Students',
          teacher: 'Teachers',
          admin: 'Admins'
        } as const;
        (paths[path] ??= {})[method] = {
          summary,
          tags: [GROUPS.find(([pattern]) => pattern.test(layer.route!.path))?.[1] ?? 'Other'],
          'x-access': access,
          ...(about.rate && { 'x-rate': about.rate }),
          'x-who':
            who ??
            [access]
              .flat()
              .map(role => roles[role])
              .join(' and '),
          security: access === 'public' ? [] : [{ session: [] }],
          parameters: [...inside(about.params, 'path'), ...inside(about.query, 'query')],
          ...(body && { requestBody: { required: true, content: { 'application/json': { schema: body } } } }),
          ...(upload && {
            requestBody: {
              required: true,
              content: {
                'multipart/form-data': {
                  schema: {
                    type: 'object',
                    properties: { [upload]: { type: 'string', format: 'binary' } },
                    required: [upload]
                  }
                }
              }
            }
          }),
          responses: {
            [about.status ?? 200]: { description: 'Done' },
            default: {
              description: 'An error with a code and a message',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
            }
          }
        };
      }
    }
  };
  walk(api.stack as unknown as Layer[]);
  return {
    openapi: '3.1.0',
    info: {
      title: 'Quiz LMS',
      version: '2',
      description: 'The same addresses that the pages use. Sign in with POST /auth/sign-in and keep the cookie.'
    },
    servers: [{ url: '/api' }],
    paths: Object.fromEntries(Object.entries(paths).sort(([a], [b]) => a.localeCompare(b))),
    components: {
      securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'quiz_session' } },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                fields: { type: 'object', additionalProperties: { type: 'string' } }
              },
              required: ['code', 'message']
            }
          }
        }
      }
    }
  };
}
export type Api = ReturnType<typeof describeApi>;

/** `of` comes later, because the description contains itself. */
export const docsRoutes = (of: () => Router) => {
  let made: Api | undefined;
  return Router().get(
    '/openapi.json',
    route({ access: ['teacher', 'admin'] }, () => (made ??= describeApi(of())))
  );
};
