import type { CodegenConfig } from '@graphql-codegen/cli'

const config: CodegenConfig = {
  schema: 'schema.graphql',
  documents: 'src/**/*.graphql',
  generates: {
    'src/lib/graphql.generated.ts': {
      plugins: ['typescript-operations', 'typed-document-node'],
      config: { nonOptionalTypename: true, skipTypeNameForRoot: true, useTypeImports: true },
    },
  },
}

export default config
