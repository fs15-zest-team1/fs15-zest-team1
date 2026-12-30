import { graphql } from '@/gql';

export const MeQuery = graphql(`
  query Me {
    me {
      id
      email
      nickname
      preferredCategory
      githubUsername
      aiConsentAt
      hasValidAiConsent
      oauthAccount {
        provider
        providerUsername
      }
    }
  }
`);

export const UpdateProfileMutation = graphql(`
  mutation UpdateProfile($input: UpdateProfileInput!) {
    updateProfile(input: $input) {
      id
    }
  }
`);

export const GrantAiConsentMutation = graphql(`
  mutation GrantAiConsent($version: String!) {
    grantAiConsent(version: $version) {
      id
    }
  }
`);

export const RevokeAiConsentMutation = graphql(`
  mutation RevokeAiConsent {
    revokeAiConsent {
      id
    }
  }
`);
