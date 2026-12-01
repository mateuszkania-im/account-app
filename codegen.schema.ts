import type { CodegenConfig } from '@graphql-codegen/cli'

import { DEFAULT_ENDPOINT } from './server/endpoint.ts'

const config: CodegenConfig = {
  schema: DEFAULT_ENDPOINT,
  generates: { 'schema.graphql': { plugins: ['schema-ast'] } },
}

export default config
