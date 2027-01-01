import { graphql } from '@/gql';

export const GapFields = graphql(`
  fragment JobGapFields on JobGapAnalysis {
    id
    applicationId
    analyzedAt
    overallFitScore
    isStale
    radarScores {
      axis
      requiredScore
      myScore
    }
    requirementChecks {
      requirementType
      requirementText
      isMet
      evidenceSummary
      relatedExperienceId
      defenseGuide
    }
    recommendedExperiences {
      experienceId
      matchScore
      reason
    }
  }
`);

export const GetJobGap = graphql(`
  query GetJobGap($appId: ID!) {
    application(id: $appId) {
      id
      isClosed
      jobPosting {
        updatedAt
        companyName
        positionTitle
        requiredSkills
        mainTasks
        qualifications
        preferredQualifications
      }
    }
    experiences {
      id
      title
    }
    jobGapAnalysis(applicationId: $appId) {
      ...JobGapFields
    }
  }
`);

export const RunJobGap = graphql(`
  mutation RunJobGap($appId: ID!) {
    runJobGapAnalysis(applicationId: $appId) {
      remainingAiQuota
      gapAnalysis {
        ...JobGapFields
      }
    }
  }
`);
