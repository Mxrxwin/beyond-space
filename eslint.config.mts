import tseslint from 'typescript-eslint'
export default [
  { ignores: ['dist/**', '.test-build/**'] },
  ...tseslint.configs.recommended,
  { rules: { '@typescript-eslint/consistent-type-imports': 'error' } },
]
