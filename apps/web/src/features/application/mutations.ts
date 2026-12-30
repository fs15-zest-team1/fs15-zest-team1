import { graphql } from '@/gql';

export const CreateScheduleMutation = graphql(`
  mutation CreateSchedule($applicationId: ID!, $input: CreateScheduleInput!) {
    createSchedule(applicationId: $applicationId, input: $input) {
      id
    }
  }
`);

export const UpdateScheduleMutation = graphql(`
  mutation UpdateSchedule($id: ID!, $input: UpdateScheduleInput!) {
    updateSchedule(id: $id, input: $input) {
      id
    }
  }
`);

export const DeleteScheduleMutation = graphql(`
  mutation DeleteSchedule($id: ID!) {
    deleteSchedule(id: $id)
  }
`);

export const TransitionStatusMutation = graphql(`
  mutation TransitionApplicationStatus(
    $id: ID!
    $toStatus: ApplicationStatus!
    $memo: String
  ) {
    transitionApplicationStatus(id: $id, toStatus: $toStatus, memo: $memo) {
      id
    }
  }
`);

export const UpdateNotesMutation = graphql(`
  mutation UpdateApplicationNotes($id: ID!, $notes: String) {
    updateApplicationNotes(id: $id, notes: $notes) {
      id
    }
  }
`);

export const DeleteApplicationMutation = graphql(`
  mutation DeleteApplication($id: ID!) {
    deleteApplication(id: $id)
  }
`);
