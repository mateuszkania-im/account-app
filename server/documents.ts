export const DOCUMENTS = {
  Login: `
    mutation Login($email: String!, $password: String!) {
      login(input: { identifier: $email, password: $password }) {
        jwt
        user {
          id
        }
      }
    }
  `,
  User: `
    query User($id: ID!) {
      user(id: $id) {
        __typename
        id
        firstName
        lastName
      }
    }
  `,
}
