const strapiError = (message: string, exception: object) => ({
  data: null,
  errors: [{ message, extensions: { code: 'INTERNAL_SERVER_ERROR', exception } }],
})

export const wrongCredentials = strapiError('Bad Request', {
  data: { message: [{ messages: [{ id: 'Auth.form.error.invalid' }] }] },
})
export const invalidToken = strapiError('Invalid token.', { output: { statusCode: 401 } })
export const forbidden = strapiError('Forbidden', { output: { statusCode: 403 } })

export const user = (firstName: unknown, lastName: unknown) => ({
  data: { user: { __typename: 'UsersPermissionsUser', id: '1', firstName, lastName } },
})
