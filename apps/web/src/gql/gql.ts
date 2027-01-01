/* eslint-disable */
import * as types from './graphql';
import { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment JobGapFields on JobGapAnalysis {\n    id\n    applicationId\n    analyzedAt\n    overallFitScore\n    isStale\n    radarScores {\n      axis\n      requiredScore\n      myScore\n    }\n    requirementChecks {\n      requirementType\n      requirementText\n      isMet\n      evidenceSummary\n      relatedExperienceId\n      defenseGuide\n    }\n    recommendedExperiences {\n      experienceId\n      matchScore\n      reason\n    }\n  }\n": typeof types.JobGapFieldsFragmentDoc,
    "\n  query GetJobGap($appId: ID!) {\n    application(id: $appId) {\n      id\n      isClosed\n      jobPosting {\n        updatedAt\n        companyName\n        positionTitle\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n      }\n    }\n    experiences {\n      id\n      title\n    }\n    jobGapAnalysis(applicationId: $appId) {\n      ...JobGapFields\n    }\n  }\n": typeof types.GetJobGapDocument,
    "\n  mutation RunJobGap($appId: ID!) {\n    runJobGapAnalysis(applicationId: $appId) {\n      remainingAiQuota\n      gapAnalysis {\n        ...JobGapFields\n      }\n    }\n  }\n": typeof types.RunJobGapDocument,
    "\n  query JobViewer {\n    me {\n      role\n    }\n  }\n": typeof types.JobViewerDocument,
    "\n  mutation ExtractJobUrl($url: String!) {\n    extractJobPostingUrl(url: $url) {\n      url\n      extractedText\n      characterCount\n      isDuplicateUrl\n      existingApplicationId\n    }\n  }\n": typeof types.ExtractJobUrlDocument,
    "\n  mutation ParseJob($rawContent: String!, $sourceUrl: String) {\n    parseJobPosting(rawContent: $rawContent, sourceUrl: $sourceUrl) {\n      draft {\n        companyName\n        positionTitle\n        roleCategory\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n        deadlineAt\n      }\n      isDuplicateUrl\n      existingApplicationId\n      remainingAiQuota\n    }\n  }\n": typeof types.ParseJobDocument,
    "\n  mutation CreateJob($input: CreateJobPostingInput!) {\n    createJobPosting(input: $input) {\n      id\n    }\n  }\n": typeof types.CreateJobDocument,
    "\n  query GetJob($appId: ID!) {\n    application(id: $appId) {\n      id\n      isClosed\n      jobPosting {\n        id\n        companyName\n        positionTitle\n        roleCategory\n        sourceUrl\n        rawContent\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n        deadlineAt\n      }\n    }\n  }\n": typeof types.GetJobDocument,
    "\n  mutation DeleteJob($id: ID!) {\n    deleteJobPosting(id: $id)\n  }\n": typeof types.DeleteJobDocument,
    "\n  mutation UpdateJob($id: ID!, $input: UpdateJobPostingInput!) {\n    updateJobPosting(id: $id, input: $input) {\n      id\n    }\n  }\n": typeof types.UpdateJobDocument,
    "\n  fragment PublicCardFields on PublicJobPosting {\n    id\n    title\n    companyName\n    roleCategory\n    employmentType\n    location\n    deadlineAt\n  }\n": typeof types.PublicCardFieldsFragmentDoc,
    "\n  query PublicJobs($filter: PublicJobPostingFilterInput!) {\n    publicJobPostings(filter: $filter) {\n      items {\n        ...PublicCardFields\n      }\n      nextCursor\n      hasNextPage\n    }\n  }\n": typeof types.PublicJobsDocument,
    "\n  mutation ImportPublicJob($id: ID!) {\n    importPublicJobPosting(externalJobId: $id) {\n      id\n    }\n  }\n": typeof types.ImportPublicJobDocument,
    "\n  query PublicJobDetail($id: ID!) {\n    publicJobPosting(id: $id) {\n      ...PublicCardFields\n      originalUrl\n      summaryText\n      importedApplicationId\n    }\n  }\n": typeof types.PublicJobDetailDocument,
    "\n  mutation GrantAiConsent($version: String!) {\n    grantAiConsent(version: $version) {\n      id\n    }\n  }\n": typeof types.GrantAiConsentDocument,
    "\n  query Me {\n    me {\n      id\n      email\n      nickname\n      preferredCategory\n      githubUsername\n      aiConsentAt\n      hasValidAiConsent\n      oauthAccount {\n        provider\n        providerUsername\n      }\n    }\n  }\n": typeof types.MeDocument,
    "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      id\n    }\n  }\n": typeof types.UpdateProfileDocument,
    "\n  mutation RevokeAiConsent {\n    revokeAiConsent {\n      id\n    }\n  }\n": typeof types.RevokeAiConsentDocument,
    "\n  fragment ApplicationCard on Application {\n    id\n    currentStatus\n    appliedAt\n    closedAt\n    schedules {\n      id\n      title\n      scheduledAt\n      isCompleted\n    }\n  }\n": typeof types.ApplicationCardFragmentDoc,
    "\n  fragment CalendarSchedule on ApplicationSchedule {\n    id\n    applicationId\n    companyName\n    title\n    scheduledAt\n    locationOrLink\n    isCompleted\n  }\n": typeof types.CalendarScheduleFragmentDoc,
    "\n  fragment ApplicationDetail on Application {\n    id\n    currentStatus\n    isClosed\n    notes\n    statusHistories {\n      id\n      fromStatus\n      toStatus\n      memo\n      changedAt\n    }\n    schedules {\n      id\n      scheduleType\n      title\n      scheduledAt\n      endsAt\n      dDay\n      locationOrLink\n      memo\n      isAutoGenerated\n      isCompleted\n    }\n  }\n": typeof types.ApplicationDetailFragmentDoc,
    "\n  mutation CreateSchedule($applicationId: ID!, $input: CreateScheduleInput!) {\n    createSchedule(applicationId: $applicationId, input: $input) {\n      id\n    }\n  }\n": typeof types.CreateScheduleDocument,
    "\n  mutation UpdateSchedule($id: ID!, $input: UpdateScheduleInput!) {\n    updateSchedule(id: $id, input: $input) {\n      id\n    }\n  }\n": typeof types.UpdateScheduleDocument,
    "\n  mutation DeleteSchedule($id: ID!) {\n    deleteSchedule(id: $id)\n  }\n": typeof types.DeleteScheduleDocument,
    "\n  mutation TransitionApplicationStatus(\n    $id: ID!\n    $toStatus: ApplicationStatus!\n    $memo: String\n  ) {\n    transitionApplicationStatus(id: $id, toStatus: $toStatus, memo: $memo) {\n      id\n    }\n  }\n": typeof types.TransitionApplicationStatusDocument,
    "\n  mutation UpdateApplicationNotes($id: ID!, $notes: String) {\n    updateApplicationNotes(id: $id, notes: $notes) {\n      id\n    }\n  }\n": typeof types.UpdateApplicationNotesDocument,
    "\n  mutation DeleteApplication($id: ID!) {\n    deleteApplication(id: $id)\n  }\n": typeof types.DeleteApplicationDocument,
    "\n  query Applications($filter: ApplicationFilterInput) {\n    applications(filter: $filter) {\n      ...ApplicationCard\n      jobPosting {\n        companyName\n        positionTitle\n      }\n    }\n    applicationStats {\n      byStatus {\n        status\n        count\n      }\n    }\n  }\n": typeof types.ApplicationsDocument,
    "\n  query ApplicationDetailPage($id: ID!) {\n    application(id: $id) {\n      ...ApplicationDetail\n      jobPosting {\n        companyName\n        positionTitle\n      }\n    }\n  }\n": typeof types.ApplicationDetailPageDocument,
    "\n  query CalendarSchedules {\n    schedules(filter: { includeUndecided: true }) {\n      ...CalendarSchedule\n    }\n    applications {\n      id\n      isClosed\n    }\n  }\n": typeof types.CalendarSchedulesDocument,
    "\n  query CalendarExpiringCertifications {\n    dashboardSummary {\n      expiringCertifications {\n        id\n        name\n        expiresAt\n      }\n    }\n  }\n": typeof types.CalendarExpiringCertificationsDocument,
    "\n  query ApplicationCoverLetterState($applicationId: ID!) {\n    coverLetters(applicationId: $applicationId) {\n      id\n    }\n  }\n": typeof types.ApplicationCoverLetterStateDocument,
    "\n  fragment CertificationFields on Certification {\n    id\n    name\n    issuer\n    scoreOrGrade\n    acquiredAt\n    expiresAt\n    daysUntilExpiry\n    isExpiringSoon\n  }\n": typeof types.CertificationFieldsFragmentDoc,
    "\n  mutation CreateCertification($input: CreateCertificationInput!) {\n    createCertification(input: $input) {\n      ...CertificationFields\n    }\n  }\n": typeof types.CreateCertificationDocument,
    "\n  mutation UpdateCertification($id: ID!, $input: UpdateCertificationInput!) {\n    updateCertification(id: $id, input: $input) {\n      ...CertificationFields\n    }\n  }\n": typeof types.UpdateCertificationDocument,
    "\n  mutation DeleteCertification($id: ID!) {\n    deleteCertification(id: $id)\n  }\n": typeof types.DeleteCertificationDocument,
    "\n  query Certifications {\n    certifications {\n      ...CertificationFields\n    }\n  }\n": typeof types.CertificationsDocument,
    "\n  mutation CreateCoverLetter(\n    $applicationId: ID!\n    $input: CreateCoverLetterInput!\n  ) {\n    createCoverLetter(applicationId: $applicationId, input: $input) {\n      id\n      ...CoverLetterFields\n    }\n  }\n": typeof types.CreateCoverLetterDocument,
    "\n  mutation UpdateCoverLetter($id: ID!, $input: UpdateCoverLetterInput!) {\n    updateCoverLetter(id: $id, input: $input) {\n      id\n      ...CoverLetterFields\n    }\n  }\n": typeof types.UpdateCoverLetterDocument,
    "\n  mutation DeleteCoverLetter($id: ID!) {\n    deleteCoverLetter(id: $id)\n  }\n": typeof types.DeleteCoverLetterDocument,
    "\n  fragment CoverLetterFields on CoverLetter {\n    id\n    questionOrder\n    questionText\n    charLimit\n    includeSpaces\n    content\n  }\n": typeof types.CoverLetterFieldsFragmentDoc,
    "\n  query CoverLetters($applicationId: ID!) {\n    application(id: $applicationId) {\n      id\n      isClosed\n      jobPosting {\n        id\n        companyName\n        positionTitle\n      }\n    }\n    coverLetters(applicationId: $applicationId) {\n      id\n      ...CoverLetterFields\n    }\n  }\n": typeof types.CoverLettersDocument,
    "\n  fragment TagFields on Tag {\n    id\n    name\n    axis\n    isActive\n    description\n    displayOrder\n    targetCategory\n  }\n": typeof types.TagFieldsFragmentDoc,
    "\n  fragment ExperienceFields on Experience {\n    id\n    title\n    roleTitle\n    periodStart\n    periodEnd\n    isOngoing\n    toolsAndSkills\n    situation\n    task\n    action\n    result\n    sourceType\n    sourceUrl\n    citedCoverLetterCount\n    tags {\n      isAiSuggested\n      tag {\n        ...TagFields\n      }\n    }\n  }\n": typeof types.ExperienceFieldsFragmentDoc,
    "\n  mutation CreateExperience(\n    $input: CreateExperienceInput!\n    $extractionToken: String\n  ) {\n    createExperience(input: $input, extractionToken: $extractionToken) {\n      id\n    }\n  }\n": typeof types.CreateExperienceDocument,
    "\n  mutation ExtractGithubExperience($input: ExtractGithubExperienceInput!) {\n    extractGithubExperience(input: $input) {\n      extractionToken\n      isDuplicateRepo\n      existingExperienceId\n      remainingAiQuota\n      sourceUrl\n      sourceMetadata {\n        githubAuthor\n        isVerifiedOwner\n        analyzedPrCount\n        analyzedIssueCount\n      }\n      suggestedTags {\n        ...TagFields\n      }\n      draft {\n        title\n        roleTitle\n        toolsAndSkills\n        situation\n        task\n        action\n        result\n      }\n    }\n  }\n": typeof types.ExtractGithubExperienceDocument,
    "\n  mutation ChatStarInterview($input: StarInterviewChatInput!) {\n    chatStarInterview(input: $input) {\n      isComplete\n      nextQuestion\n      missingElements\n      extractionToken\n      remainingAiQuota\n      suggestedTags {\n        ...TagFields\n      }\n      draft {\n        title\n        roleTitle\n        toolsAndSkills\n        situation\n        task\n        action\n        result\n      }\n    }\n  }\n": typeof types.ChatStarInterviewDocument,
    "\n  mutation UpdateExperience($id: ID!, $input: UpdateExperienceInput!) {\n    updateExperience(id: $id, input: $input) {\n      id\n    }\n  }\n": typeof types.UpdateExperienceDocument,
    "\n  mutation DeleteExperience($id: ID!) {\n    deleteExperience(id: $id)\n  }\n": typeof types.DeleteExperienceDocument,
    "\n  mutation SuggestExperienceTags($input: SuggestExperienceTagsInput!) {\n    suggestExperienceTags(input: $input) {\n      remainingAiQuota\n      suggestedTags {\n        ...TagFields\n      }\n    }\n  }\n": typeof types.SuggestExperienceTagsDocument,
    "\n  query Experiences($filter: ExperienceFilterInput) {\n    experiences(filter: $filter) {\n      ...ExperienceFields\n    }\n  }\n": typeof types.ExperiencesDocument,
    "\n  query Experience($id: ID!) {\n    experience(id: $id) {\n      ...ExperienceFields\n    }\n  }\n": typeof types.ExperienceDocument,
    "\n  query Tags($onlyActive: Boolean) {\n    tags(onlyActive: $onlyActive) {\n      ...TagFields\n    }\n  }\n": typeof types.TagsDocument,
    "\n  query Health {\n    health\n  }\n": typeof types.HealthDocument,
};
const documents: Documents = {
    "\n  fragment JobGapFields on JobGapAnalysis {\n    id\n    applicationId\n    analyzedAt\n    overallFitScore\n    isStale\n    radarScores {\n      axis\n      requiredScore\n      myScore\n    }\n    requirementChecks {\n      requirementType\n      requirementText\n      isMet\n      evidenceSummary\n      relatedExperienceId\n      defenseGuide\n    }\n    recommendedExperiences {\n      experienceId\n      matchScore\n      reason\n    }\n  }\n": types.JobGapFieldsFragmentDoc,
    "\n  query GetJobGap($appId: ID!) {\n    application(id: $appId) {\n      id\n      isClosed\n      jobPosting {\n        updatedAt\n        companyName\n        positionTitle\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n      }\n    }\n    experiences {\n      id\n      title\n    }\n    jobGapAnalysis(applicationId: $appId) {\n      ...JobGapFields\n    }\n  }\n": types.GetJobGapDocument,
    "\n  mutation RunJobGap($appId: ID!) {\n    runJobGapAnalysis(applicationId: $appId) {\n      remainingAiQuota\n      gapAnalysis {\n        ...JobGapFields\n      }\n    }\n  }\n": types.RunJobGapDocument,
    "\n  query JobViewer {\n    me {\n      role\n    }\n  }\n": types.JobViewerDocument,
    "\n  mutation ExtractJobUrl($url: String!) {\n    extractJobPostingUrl(url: $url) {\n      url\n      extractedText\n      characterCount\n      isDuplicateUrl\n      existingApplicationId\n    }\n  }\n": types.ExtractJobUrlDocument,
    "\n  mutation ParseJob($rawContent: String!, $sourceUrl: String) {\n    parseJobPosting(rawContent: $rawContent, sourceUrl: $sourceUrl) {\n      draft {\n        companyName\n        positionTitle\n        roleCategory\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n        deadlineAt\n      }\n      isDuplicateUrl\n      existingApplicationId\n      remainingAiQuota\n    }\n  }\n": types.ParseJobDocument,
    "\n  mutation CreateJob($input: CreateJobPostingInput!) {\n    createJobPosting(input: $input) {\n      id\n    }\n  }\n": types.CreateJobDocument,
    "\n  query GetJob($appId: ID!) {\n    application(id: $appId) {\n      id\n      isClosed\n      jobPosting {\n        id\n        companyName\n        positionTitle\n        roleCategory\n        sourceUrl\n        rawContent\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n        deadlineAt\n      }\n    }\n  }\n": types.GetJobDocument,
    "\n  mutation DeleteJob($id: ID!) {\n    deleteJobPosting(id: $id)\n  }\n": types.DeleteJobDocument,
    "\n  mutation UpdateJob($id: ID!, $input: UpdateJobPostingInput!) {\n    updateJobPosting(id: $id, input: $input) {\n      id\n    }\n  }\n": types.UpdateJobDocument,
    "\n  fragment PublicCardFields on PublicJobPosting {\n    id\n    title\n    companyName\n    roleCategory\n    employmentType\n    location\n    deadlineAt\n  }\n": types.PublicCardFieldsFragmentDoc,
    "\n  query PublicJobs($filter: PublicJobPostingFilterInput!) {\n    publicJobPostings(filter: $filter) {\n      items {\n        ...PublicCardFields\n      }\n      nextCursor\n      hasNextPage\n    }\n  }\n": types.PublicJobsDocument,
    "\n  mutation ImportPublicJob($id: ID!) {\n    importPublicJobPosting(externalJobId: $id) {\n      id\n    }\n  }\n": types.ImportPublicJobDocument,
    "\n  query PublicJobDetail($id: ID!) {\n    publicJobPosting(id: $id) {\n      ...PublicCardFields\n      originalUrl\n      summaryText\n      importedApplicationId\n    }\n  }\n": types.PublicJobDetailDocument,
    "\n  mutation GrantAiConsent($version: String!) {\n    grantAiConsent(version: $version) {\n      id\n    }\n  }\n": types.GrantAiConsentDocument,
    "\n  query Me {\n    me {\n      id\n      email\n      nickname\n      preferredCategory\n      githubUsername\n      aiConsentAt\n      hasValidAiConsent\n      oauthAccount {\n        provider\n        providerUsername\n      }\n    }\n  }\n": types.MeDocument,
    "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      id\n    }\n  }\n": types.UpdateProfileDocument,
    "\n  mutation RevokeAiConsent {\n    revokeAiConsent {\n      id\n    }\n  }\n": types.RevokeAiConsentDocument,
    "\n  fragment ApplicationCard on Application {\n    id\n    currentStatus\n    appliedAt\n    closedAt\n    schedules {\n      id\n      title\n      scheduledAt\n      isCompleted\n    }\n  }\n": types.ApplicationCardFragmentDoc,
    "\n  fragment CalendarSchedule on ApplicationSchedule {\n    id\n    applicationId\n    companyName\n    title\n    scheduledAt\n    locationOrLink\n    isCompleted\n  }\n": types.CalendarScheduleFragmentDoc,
    "\n  fragment ApplicationDetail on Application {\n    id\n    currentStatus\n    isClosed\n    notes\n    statusHistories {\n      id\n      fromStatus\n      toStatus\n      memo\n      changedAt\n    }\n    schedules {\n      id\n      scheduleType\n      title\n      scheduledAt\n      endsAt\n      dDay\n      locationOrLink\n      memo\n      isAutoGenerated\n      isCompleted\n    }\n  }\n": types.ApplicationDetailFragmentDoc,
    "\n  mutation CreateSchedule($applicationId: ID!, $input: CreateScheduleInput!) {\n    createSchedule(applicationId: $applicationId, input: $input) {\n      id\n    }\n  }\n": types.CreateScheduleDocument,
    "\n  mutation UpdateSchedule($id: ID!, $input: UpdateScheduleInput!) {\n    updateSchedule(id: $id, input: $input) {\n      id\n    }\n  }\n": types.UpdateScheduleDocument,
    "\n  mutation DeleteSchedule($id: ID!) {\n    deleteSchedule(id: $id)\n  }\n": types.DeleteScheduleDocument,
    "\n  mutation TransitionApplicationStatus(\n    $id: ID!\n    $toStatus: ApplicationStatus!\n    $memo: String\n  ) {\n    transitionApplicationStatus(id: $id, toStatus: $toStatus, memo: $memo) {\n      id\n    }\n  }\n": types.TransitionApplicationStatusDocument,
    "\n  mutation UpdateApplicationNotes($id: ID!, $notes: String) {\n    updateApplicationNotes(id: $id, notes: $notes) {\n      id\n    }\n  }\n": types.UpdateApplicationNotesDocument,
    "\n  mutation DeleteApplication($id: ID!) {\n    deleteApplication(id: $id)\n  }\n": types.DeleteApplicationDocument,
    "\n  query Applications($filter: ApplicationFilterInput) {\n    applications(filter: $filter) {\n      ...ApplicationCard\n      jobPosting {\n        companyName\n        positionTitle\n      }\n    }\n    applicationStats {\n      byStatus {\n        status\n        count\n      }\n    }\n  }\n": types.ApplicationsDocument,
    "\n  query ApplicationDetailPage($id: ID!) {\n    application(id: $id) {\n      ...ApplicationDetail\n      jobPosting {\n        companyName\n        positionTitle\n      }\n    }\n  }\n": types.ApplicationDetailPageDocument,
    "\n  query CalendarSchedules {\n    schedules(filter: { includeUndecided: true }) {\n      ...CalendarSchedule\n    }\n    applications {\n      id\n      isClosed\n    }\n  }\n": types.CalendarSchedulesDocument,
    "\n  query CalendarExpiringCertifications {\n    dashboardSummary {\n      expiringCertifications {\n        id\n        name\n        expiresAt\n      }\n    }\n  }\n": types.CalendarExpiringCertificationsDocument,
    "\n  query ApplicationCoverLetterState($applicationId: ID!) {\n    coverLetters(applicationId: $applicationId) {\n      id\n    }\n  }\n": types.ApplicationCoverLetterStateDocument,
    "\n  fragment CertificationFields on Certification {\n    id\n    name\n    issuer\n    scoreOrGrade\n    acquiredAt\n    expiresAt\n    daysUntilExpiry\n    isExpiringSoon\n  }\n": types.CertificationFieldsFragmentDoc,
    "\n  mutation CreateCertification($input: CreateCertificationInput!) {\n    createCertification(input: $input) {\n      ...CertificationFields\n    }\n  }\n": types.CreateCertificationDocument,
    "\n  mutation UpdateCertification($id: ID!, $input: UpdateCertificationInput!) {\n    updateCertification(id: $id, input: $input) {\n      ...CertificationFields\n    }\n  }\n": types.UpdateCertificationDocument,
    "\n  mutation DeleteCertification($id: ID!) {\n    deleteCertification(id: $id)\n  }\n": types.DeleteCertificationDocument,
    "\n  query Certifications {\n    certifications {\n      ...CertificationFields\n    }\n  }\n": types.CertificationsDocument,
    "\n  mutation CreateCoverLetter(\n    $applicationId: ID!\n    $input: CreateCoverLetterInput!\n  ) {\n    createCoverLetter(applicationId: $applicationId, input: $input) {\n      id\n      ...CoverLetterFields\n    }\n  }\n": types.CreateCoverLetterDocument,
    "\n  mutation UpdateCoverLetter($id: ID!, $input: UpdateCoverLetterInput!) {\n    updateCoverLetter(id: $id, input: $input) {\n      id\n      ...CoverLetterFields\n    }\n  }\n": types.UpdateCoverLetterDocument,
    "\n  mutation DeleteCoverLetter($id: ID!) {\n    deleteCoverLetter(id: $id)\n  }\n": types.DeleteCoverLetterDocument,
    "\n  fragment CoverLetterFields on CoverLetter {\n    id\n    questionOrder\n    questionText\n    charLimit\n    includeSpaces\n    content\n  }\n": types.CoverLetterFieldsFragmentDoc,
    "\n  query CoverLetters($applicationId: ID!) {\n    application(id: $applicationId) {\n      id\n      isClosed\n      jobPosting {\n        id\n        companyName\n        positionTitle\n      }\n    }\n    coverLetters(applicationId: $applicationId) {\n      id\n      ...CoverLetterFields\n    }\n  }\n": types.CoverLettersDocument,
    "\n  fragment TagFields on Tag {\n    id\n    name\n    axis\n    isActive\n    description\n    displayOrder\n    targetCategory\n  }\n": types.TagFieldsFragmentDoc,
    "\n  fragment ExperienceFields on Experience {\n    id\n    title\n    roleTitle\n    periodStart\n    periodEnd\n    isOngoing\n    toolsAndSkills\n    situation\n    task\n    action\n    result\n    sourceType\n    sourceUrl\n    citedCoverLetterCount\n    tags {\n      isAiSuggested\n      tag {\n        ...TagFields\n      }\n    }\n  }\n": types.ExperienceFieldsFragmentDoc,
    "\n  mutation CreateExperience(\n    $input: CreateExperienceInput!\n    $extractionToken: String\n  ) {\n    createExperience(input: $input, extractionToken: $extractionToken) {\n      id\n    }\n  }\n": types.CreateExperienceDocument,
    "\n  mutation ExtractGithubExperience($input: ExtractGithubExperienceInput!) {\n    extractGithubExperience(input: $input) {\n      extractionToken\n      isDuplicateRepo\n      existingExperienceId\n      remainingAiQuota\n      sourceUrl\n      sourceMetadata {\n        githubAuthor\n        isVerifiedOwner\n        analyzedPrCount\n        analyzedIssueCount\n      }\n      suggestedTags {\n        ...TagFields\n      }\n      draft {\n        title\n        roleTitle\n        toolsAndSkills\n        situation\n        task\n        action\n        result\n      }\n    }\n  }\n": types.ExtractGithubExperienceDocument,
    "\n  mutation ChatStarInterview($input: StarInterviewChatInput!) {\n    chatStarInterview(input: $input) {\n      isComplete\n      nextQuestion\n      missingElements\n      extractionToken\n      remainingAiQuota\n      suggestedTags {\n        ...TagFields\n      }\n      draft {\n        title\n        roleTitle\n        toolsAndSkills\n        situation\n        task\n        action\n        result\n      }\n    }\n  }\n": types.ChatStarInterviewDocument,
    "\n  mutation UpdateExperience($id: ID!, $input: UpdateExperienceInput!) {\n    updateExperience(id: $id, input: $input) {\n      id\n    }\n  }\n": types.UpdateExperienceDocument,
    "\n  mutation DeleteExperience($id: ID!) {\n    deleteExperience(id: $id)\n  }\n": types.DeleteExperienceDocument,
    "\n  mutation SuggestExperienceTags($input: SuggestExperienceTagsInput!) {\n    suggestExperienceTags(input: $input) {\n      remainingAiQuota\n      suggestedTags {\n        ...TagFields\n      }\n    }\n  }\n": types.SuggestExperienceTagsDocument,
    "\n  query Experiences($filter: ExperienceFilterInput) {\n    experiences(filter: $filter) {\n      ...ExperienceFields\n    }\n  }\n": types.ExperiencesDocument,
    "\n  query Experience($id: ID!) {\n    experience(id: $id) {\n      ...ExperienceFields\n    }\n  }\n": types.ExperienceDocument,
    "\n  query Tags($onlyActive: Boolean) {\n    tags(onlyActive: $onlyActive) {\n      ...TagFields\n    }\n  }\n": types.TagsDocument,
    "\n  query Health {\n    health\n  }\n": types.HealthDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment JobGapFields on JobGapAnalysis {\n    id\n    applicationId\n    analyzedAt\n    overallFitScore\n    isStale\n    radarScores {\n      axis\n      requiredScore\n      myScore\n    }\n    requirementChecks {\n      requirementType\n      requirementText\n      isMet\n      evidenceSummary\n      relatedExperienceId\n      defenseGuide\n    }\n    recommendedExperiences {\n      experienceId\n      matchScore\n      reason\n    }\n  }\n"): (typeof documents)["\n  fragment JobGapFields on JobGapAnalysis {\n    id\n    applicationId\n    analyzedAt\n    overallFitScore\n    isStale\n    radarScores {\n      axis\n      requiredScore\n      myScore\n    }\n    requirementChecks {\n      requirementType\n      requirementText\n      isMet\n      evidenceSummary\n      relatedExperienceId\n      defenseGuide\n    }\n    recommendedExperiences {\n      experienceId\n      matchScore\n      reason\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetJobGap($appId: ID!) {\n    application(id: $appId) {\n      id\n      isClosed\n      jobPosting {\n        updatedAt\n        companyName\n        positionTitle\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n      }\n    }\n    experiences {\n      id\n      title\n    }\n    jobGapAnalysis(applicationId: $appId) {\n      ...JobGapFields\n    }\n  }\n"): (typeof documents)["\n  query GetJobGap($appId: ID!) {\n    application(id: $appId) {\n      id\n      isClosed\n      jobPosting {\n        updatedAt\n        companyName\n        positionTitle\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n      }\n    }\n    experiences {\n      id\n      title\n    }\n    jobGapAnalysis(applicationId: $appId) {\n      ...JobGapFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RunJobGap($appId: ID!) {\n    runJobGapAnalysis(applicationId: $appId) {\n      remainingAiQuota\n      gapAnalysis {\n        ...JobGapFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation RunJobGap($appId: ID!) {\n    runJobGapAnalysis(applicationId: $appId) {\n      remainingAiQuota\n      gapAnalysis {\n        ...JobGapFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query JobViewer {\n    me {\n      role\n    }\n  }\n"): (typeof documents)["\n  query JobViewer {\n    me {\n      role\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ExtractJobUrl($url: String!) {\n    extractJobPostingUrl(url: $url) {\n      url\n      extractedText\n      characterCount\n      isDuplicateUrl\n      existingApplicationId\n    }\n  }\n"): (typeof documents)["\n  mutation ExtractJobUrl($url: String!) {\n    extractJobPostingUrl(url: $url) {\n      url\n      extractedText\n      characterCount\n      isDuplicateUrl\n      existingApplicationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ParseJob($rawContent: String!, $sourceUrl: String) {\n    parseJobPosting(rawContent: $rawContent, sourceUrl: $sourceUrl) {\n      draft {\n        companyName\n        positionTitle\n        roleCategory\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n        deadlineAt\n      }\n      isDuplicateUrl\n      existingApplicationId\n      remainingAiQuota\n    }\n  }\n"): (typeof documents)["\n  mutation ParseJob($rawContent: String!, $sourceUrl: String) {\n    parseJobPosting(rawContent: $rawContent, sourceUrl: $sourceUrl) {\n      draft {\n        companyName\n        positionTitle\n        roleCategory\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n        deadlineAt\n      }\n      isDuplicateUrl\n      existingApplicationId\n      remainingAiQuota\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateJob($input: CreateJobPostingInput!) {\n    createJobPosting(input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation CreateJob($input: CreateJobPostingInput!) {\n    createJobPosting(input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetJob($appId: ID!) {\n    application(id: $appId) {\n      id\n      isClosed\n      jobPosting {\n        id\n        companyName\n        positionTitle\n        roleCategory\n        sourceUrl\n        rawContent\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n        deadlineAt\n      }\n    }\n  }\n"): (typeof documents)["\n  query GetJob($appId: ID!) {\n    application(id: $appId) {\n      id\n      isClosed\n      jobPosting {\n        id\n        companyName\n        positionTitle\n        roleCategory\n        sourceUrl\n        rawContent\n        requiredSkills\n        mainTasks\n        qualifications\n        preferredQualifications\n        deadlineAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteJob($id: ID!) {\n    deleteJobPosting(id: $id)\n  }\n"): (typeof documents)["\n  mutation DeleteJob($id: ID!) {\n    deleteJobPosting(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateJob($id: ID!, $input: UpdateJobPostingInput!) {\n    updateJobPosting(id: $id, input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateJob($id: ID!, $input: UpdateJobPostingInput!) {\n    updateJobPosting(id: $id, input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PublicCardFields on PublicJobPosting {\n    id\n    title\n    companyName\n    roleCategory\n    employmentType\n    location\n    deadlineAt\n  }\n"): (typeof documents)["\n  fragment PublicCardFields on PublicJobPosting {\n    id\n    title\n    companyName\n    roleCategory\n    employmentType\n    location\n    deadlineAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PublicJobs($filter: PublicJobPostingFilterInput!) {\n    publicJobPostings(filter: $filter) {\n      items {\n        ...PublicCardFields\n      }\n      nextCursor\n      hasNextPage\n    }\n  }\n"): (typeof documents)["\n  query PublicJobs($filter: PublicJobPostingFilterInput!) {\n    publicJobPostings(filter: $filter) {\n      items {\n        ...PublicCardFields\n      }\n      nextCursor\n      hasNextPage\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ImportPublicJob($id: ID!) {\n    importPublicJobPosting(externalJobId: $id) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation ImportPublicJob($id: ID!) {\n    importPublicJobPosting(externalJobId: $id) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PublicJobDetail($id: ID!) {\n    publicJobPosting(id: $id) {\n      ...PublicCardFields\n      originalUrl\n      summaryText\n      importedApplicationId\n    }\n  }\n"): (typeof documents)["\n  query PublicJobDetail($id: ID!) {\n    publicJobPosting(id: $id) {\n      ...PublicCardFields\n      originalUrl\n      summaryText\n      importedApplicationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation GrantAiConsent($version: String!) {\n    grantAiConsent(version: $version) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation GrantAiConsent($version: String!) {\n    grantAiConsent(version: $version) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Me {\n    me {\n      id\n      email\n      nickname\n      preferredCategory\n      githubUsername\n      aiConsentAt\n      hasValidAiConsent\n      oauthAccount {\n        provider\n        providerUsername\n      }\n    }\n  }\n"): (typeof documents)["\n  query Me {\n    me {\n      id\n      email\n      nickname\n      preferredCategory\n      githubUsername\n      aiConsentAt\n      hasValidAiConsent\n      oauthAccount {\n        provider\n        providerUsername\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RevokeAiConsent {\n    revokeAiConsent {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation RevokeAiConsent {\n    revokeAiConsent {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ApplicationCard on Application {\n    id\n    currentStatus\n    appliedAt\n    closedAt\n    schedules {\n      id\n      title\n      scheduledAt\n      isCompleted\n    }\n  }\n"): (typeof documents)["\n  fragment ApplicationCard on Application {\n    id\n    currentStatus\n    appliedAt\n    closedAt\n    schedules {\n      id\n      title\n      scheduledAt\n      isCompleted\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment CalendarSchedule on ApplicationSchedule {\n    id\n    applicationId\n    companyName\n    title\n    scheduledAt\n    locationOrLink\n    isCompleted\n  }\n"): (typeof documents)["\n  fragment CalendarSchedule on ApplicationSchedule {\n    id\n    applicationId\n    companyName\n    title\n    scheduledAt\n    locationOrLink\n    isCompleted\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ApplicationDetail on Application {\n    id\n    currentStatus\n    isClosed\n    notes\n    statusHistories {\n      id\n      fromStatus\n      toStatus\n      memo\n      changedAt\n    }\n    schedules {\n      id\n      scheduleType\n      title\n      scheduledAt\n      endsAt\n      dDay\n      locationOrLink\n      memo\n      isAutoGenerated\n      isCompleted\n    }\n  }\n"): (typeof documents)["\n  fragment ApplicationDetail on Application {\n    id\n    currentStatus\n    isClosed\n    notes\n    statusHistories {\n      id\n      fromStatus\n      toStatus\n      memo\n      changedAt\n    }\n    schedules {\n      id\n      scheduleType\n      title\n      scheduledAt\n      endsAt\n      dDay\n      locationOrLink\n      memo\n      isAutoGenerated\n      isCompleted\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateSchedule($applicationId: ID!, $input: CreateScheduleInput!) {\n    createSchedule(applicationId: $applicationId, input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation CreateSchedule($applicationId: ID!, $input: CreateScheduleInput!) {\n    createSchedule(applicationId: $applicationId, input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateSchedule($id: ID!, $input: UpdateScheduleInput!) {\n    updateSchedule(id: $id, input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateSchedule($id: ID!, $input: UpdateScheduleInput!) {\n    updateSchedule(id: $id, input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteSchedule($id: ID!) {\n    deleteSchedule(id: $id)\n  }\n"): (typeof documents)["\n  mutation DeleteSchedule($id: ID!) {\n    deleteSchedule(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation TransitionApplicationStatus(\n    $id: ID!\n    $toStatus: ApplicationStatus!\n    $memo: String\n  ) {\n    transitionApplicationStatus(id: $id, toStatus: $toStatus, memo: $memo) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation TransitionApplicationStatus(\n    $id: ID!\n    $toStatus: ApplicationStatus!\n    $memo: String\n  ) {\n    transitionApplicationStatus(id: $id, toStatus: $toStatus, memo: $memo) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateApplicationNotes($id: ID!, $notes: String) {\n    updateApplicationNotes(id: $id, notes: $notes) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateApplicationNotes($id: ID!, $notes: String) {\n    updateApplicationNotes(id: $id, notes: $notes) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteApplication($id: ID!) {\n    deleteApplication(id: $id)\n  }\n"): (typeof documents)["\n  mutation DeleteApplication($id: ID!) {\n    deleteApplication(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Applications($filter: ApplicationFilterInput) {\n    applications(filter: $filter) {\n      ...ApplicationCard\n      jobPosting {\n        companyName\n        positionTitle\n      }\n    }\n    applicationStats {\n      byStatus {\n        status\n        count\n      }\n    }\n  }\n"): (typeof documents)["\n  query Applications($filter: ApplicationFilterInput) {\n    applications(filter: $filter) {\n      ...ApplicationCard\n      jobPosting {\n        companyName\n        positionTitle\n      }\n    }\n    applicationStats {\n      byStatus {\n        status\n        count\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ApplicationDetailPage($id: ID!) {\n    application(id: $id) {\n      ...ApplicationDetail\n      jobPosting {\n        companyName\n        positionTitle\n      }\n    }\n  }\n"): (typeof documents)["\n  query ApplicationDetailPage($id: ID!) {\n    application(id: $id) {\n      ...ApplicationDetail\n      jobPosting {\n        companyName\n        positionTitle\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query CalendarSchedules {\n    schedules(filter: { includeUndecided: true }) {\n      ...CalendarSchedule\n    }\n    applications {\n      id\n      isClosed\n    }\n  }\n"): (typeof documents)["\n  query CalendarSchedules {\n    schedules(filter: { includeUndecided: true }) {\n      ...CalendarSchedule\n    }\n    applications {\n      id\n      isClosed\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query CalendarExpiringCertifications {\n    dashboardSummary {\n      expiringCertifications {\n        id\n        name\n        expiresAt\n      }\n    }\n  }\n"): (typeof documents)["\n  query CalendarExpiringCertifications {\n    dashboardSummary {\n      expiringCertifications {\n        id\n        name\n        expiresAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ApplicationCoverLetterState($applicationId: ID!) {\n    coverLetters(applicationId: $applicationId) {\n      id\n    }\n  }\n"): (typeof documents)["\n  query ApplicationCoverLetterState($applicationId: ID!) {\n    coverLetters(applicationId: $applicationId) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment CertificationFields on Certification {\n    id\n    name\n    issuer\n    scoreOrGrade\n    acquiredAt\n    expiresAt\n    daysUntilExpiry\n    isExpiringSoon\n  }\n"): (typeof documents)["\n  fragment CertificationFields on Certification {\n    id\n    name\n    issuer\n    scoreOrGrade\n    acquiredAt\n    expiresAt\n    daysUntilExpiry\n    isExpiringSoon\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateCertification($input: CreateCertificationInput!) {\n    createCertification(input: $input) {\n      ...CertificationFields\n    }\n  }\n"): (typeof documents)["\n  mutation CreateCertification($input: CreateCertificationInput!) {\n    createCertification(input: $input) {\n      ...CertificationFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateCertification($id: ID!, $input: UpdateCertificationInput!) {\n    updateCertification(id: $id, input: $input) {\n      ...CertificationFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateCertification($id: ID!, $input: UpdateCertificationInput!) {\n    updateCertification(id: $id, input: $input) {\n      ...CertificationFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteCertification($id: ID!) {\n    deleteCertification(id: $id)\n  }\n"): (typeof documents)["\n  mutation DeleteCertification($id: ID!) {\n    deleteCertification(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Certifications {\n    certifications {\n      ...CertificationFields\n    }\n  }\n"): (typeof documents)["\n  query Certifications {\n    certifications {\n      ...CertificationFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateCoverLetter(\n    $applicationId: ID!\n    $input: CreateCoverLetterInput!\n  ) {\n    createCoverLetter(applicationId: $applicationId, input: $input) {\n      id\n      ...CoverLetterFields\n    }\n  }\n"): (typeof documents)["\n  mutation CreateCoverLetter(\n    $applicationId: ID!\n    $input: CreateCoverLetterInput!\n  ) {\n    createCoverLetter(applicationId: $applicationId, input: $input) {\n      id\n      ...CoverLetterFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateCoverLetter($id: ID!, $input: UpdateCoverLetterInput!) {\n    updateCoverLetter(id: $id, input: $input) {\n      id\n      ...CoverLetterFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateCoverLetter($id: ID!, $input: UpdateCoverLetterInput!) {\n    updateCoverLetter(id: $id, input: $input) {\n      id\n      ...CoverLetterFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteCoverLetter($id: ID!) {\n    deleteCoverLetter(id: $id)\n  }\n"): (typeof documents)["\n  mutation DeleteCoverLetter($id: ID!) {\n    deleteCoverLetter(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment CoverLetterFields on CoverLetter {\n    id\n    questionOrder\n    questionText\n    charLimit\n    includeSpaces\n    content\n  }\n"): (typeof documents)["\n  fragment CoverLetterFields on CoverLetter {\n    id\n    questionOrder\n    questionText\n    charLimit\n    includeSpaces\n    content\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query CoverLetters($applicationId: ID!) {\n    application(id: $applicationId) {\n      id\n      isClosed\n      jobPosting {\n        id\n        companyName\n        positionTitle\n      }\n    }\n    coverLetters(applicationId: $applicationId) {\n      id\n      ...CoverLetterFields\n    }\n  }\n"): (typeof documents)["\n  query CoverLetters($applicationId: ID!) {\n    application(id: $applicationId) {\n      id\n      isClosed\n      jobPosting {\n        id\n        companyName\n        positionTitle\n      }\n    }\n    coverLetters(applicationId: $applicationId) {\n      id\n      ...CoverLetterFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment TagFields on Tag {\n    id\n    name\n    axis\n    isActive\n    description\n    displayOrder\n    targetCategory\n  }\n"): (typeof documents)["\n  fragment TagFields on Tag {\n    id\n    name\n    axis\n    isActive\n    description\n    displayOrder\n    targetCategory\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ExperienceFields on Experience {\n    id\n    title\n    roleTitle\n    periodStart\n    periodEnd\n    isOngoing\n    toolsAndSkills\n    situation\n    task\n    action\n    result\n    sourceType\n    sourceUrl\n    citedCoverLetterCount\n    tags {\n      isAiSuggested\n      tag {\n        ...TagFields\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment ExperienceFields on Experience {\n    id\n    title\n    roleTitle\n    periodStart\n    periodEnd\n    isOngoing\n    toolsAndSkills\n    situation\n    task\n    action\n    result\n    sourceType\n    sourceUrl\n    citedCoverLetterCount\n    tags {\n      isAiSuggested\n      tag {\n        ...TagFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateExperience(\n    $input: CreateExperienceInput!\n    $extractionToken: String\n  ) {\n    createExperience(input: $input, extractionToken: $extractionToken) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation CreateExperience(\n    $input: CreateExperienceInput!\n    $extractionToken: String\n  ) {\n    createExperience(input: $input, extractionToken: $extractionToken) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ExtractGithubExperience($input: ExtractGithubExperienceInput!) {\n    extractGithubExperience(input: $input) {\n      extractionToken\n      isDuplicateRepo\n      existingExperienceId\n      remainingAiQuota\n      sourceUrl\n      sourceMetadata {\n        githubAuthor\n        isVerifiedOwner\n        analyzedPrCount\n        analyzedIssueCount\n      }\n      suggestedTags {\n        ...TagFields\n      }\n      draft {\n        title\n        roleTitle\n        toolsAndSkills\n        situation\n        task\n        action\n        result\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ExtractGithubExperience($input: ExtractGithubExperienceInput!) {\n    extractGithubExperience(input: $input) {\n      extractionToken\n      isDuplicateRepo\n      existingExperienceId\n      remainingAiQuota\n      sourceUrl\n      sourceMetadata {\n        githubAuthor\n        isVerifiedOwner\n        analyzedPrCount\n        analyzedIssueCount\n      }\n      suggestedTags {\n        ...TagFields\n      }\n      draft {\n        title\n        roleTitle\n        toolsAndSkills\n        situation\n        task\n        action\n        result\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ChatStarInterview($input: StarInterviewChatInput!) {\n    chatStarInterview(input: $input) {\n      isComplete\n      nextQuestion\n      missingElements\n      extractionToken\n      remainingAiQuota\n      suggestedTags {\n        ...TagFields\n      }\n      draft {\n        title\n        roleTitle\n        toolsAndSkills\n        situation\n        task\n        action\n        result\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ChatStarInterview($input: StarInterviewChatInput!) {\n    chatStarInterview(input: $input) {\n      isComplete\n      nextQuestion\n      missingElements\n      extractionToken\n      remainingAiQuota\n      suggestedTags {\n        ...TagFields\n      }\n      draft {\n        title\n        roleTitle\n        toolsAndSkills\n        situation\n        task\n        action\n        result\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateExperience($id: ID!, $input: UpdateExperienceInput!) {\n    updateExperience(id: $id, input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateExperience($id: ID!, $input: UpdateExperienceInput!) {\n    updateExperience(id: $id, input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteExperience($id: ID!) {\n    deleteExperience(id: $id)\n  }\n"): (typeof documents)["\n  mutation DeleteExperience($id: ID!) {\n    deleteExperience(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SuggestExperienceTags($input: SuggestExperienceTagsInput!) {\n    suggestExperienceTags(input: $input) {\n      remainingAiQuota\n      suggestedTags {\n        ...TagFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SuggestExperienceTags($input: SuggestExperienceTagsInput!) {\n    suggestExperienceTags(input: $input) {\n      remainingAiQuota\n      suggestedTags {\n        ...TagFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Experiences($filter: ExperienceFilterInput) {\n    experiences(filter: $filter) {\n      ...ExperienceFields\n    }\n  }\n"): (typeof documents)["\n  query Experiences($filter: ExperienceFilterInput) {\n    experiences(filter: $filter) {\n      ...ExperienceFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Experience($id: ID!) {\n    experience(id: $id) {\n      ...ExperienceFields\n    }\n  }\n"): (typeof documents)["\n  query Experience($id: ID!) {\n    experience(id: $id) {\n      ...ExperienceFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Tags($onlyActive: Boolean) {\n    tags(onlyActive: $onlyActive) {\n      ...TagFields\n    }\n  }\n"): (typeof documents)["\n  query Tags($onlyActive: Boolean) {\n    tags(onlyActive: $onlyActive) {\n      ...TagFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Health {\n    health\n  }\n"): (typeof documents)["\n  query Health {\n    health\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;