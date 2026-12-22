import { describe, expect, it } from 'vitest';
import {
  ACTIVE_APPLICATION_STATUSES,
  APPLICATION_STATUSES,
  CLOSED_APPLICATION_STATUSES,
  isActiveApplicationStatus,
  isClosedApplicationStatus,
  type ApplicationStatus,
  type ActiveApplicationStatus,
  type ClosedApplicationStatus,
} from './application-status.js';
import { canTransitionApplicationStatus } from './application-state-machine.js';

// Explicit expected policy, independent of the state machine's order calculation.
const allowedTargets: Readonly<
  Record<ActiveApplicationStatus, readonly ApplicationStatus[]>
> = {
  INTERESTED: ['APPLIED', 'DOC_PASSED', 'INTERVIEW', 'WITHDRAWN'],
  APPLIED: ['DOC_PASSED', 'INTERVIEW', 'REJECTED', 'WITHDRAWN'],
  DOC_PASSED: ['INTERVIEW', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'],
  INTERVIEW: ['ACCEPTED', 'REJECTED', 'WITHDRAWN'],
};

const activeTransitionCases = ACTIVE_APPLICATION_STATUSES.flatMap((from) =>
  APPLICATION_STATUSES.map((to) => ({
    from,
    to,
    allowed: allowedTargets[from].includes(to),
  })),
);

const validClosureHistories = [
  ['INTERESTED', 'WITHDRAWN'],
  ['APPLIED', 'WITHDRAWN'],
  ['DOC_PASSED', 'WITHDRAWN'],
  ['INTERVIEW', 'WITHDRAWN'],
  ['APPLIED', 'REJECTED'],
  ['DOC_PASSED', 'REJECTED'],
  ['INTERVIEW', 'REJECTED'],
  ['DOC_PASSED', 'ACCEPTED'],
  ['INTERVIEW', 'ACCEPTED'],
] as const satisfies readonly (readonly [
  ActiveApplicationStatus,
  ClosedApplicationStatus,
])[];

describe('application status', () => {
  it('defines seven unique statuses in ERD order', () => {
    expect(APPLICATION_STATUSES).toEqual([
      'INTERESTED',
      'APPLIED',
      'DOC_PASSED',
      'INTERVIEW',
      'ACCEPTED',
      'REJECTED',
      'WITHDRAWN',
    ]);
    expect(new Set(APPLICATION_STATUSES).size).toBe(7);
  });

  it.each(ACTIVE_APPLICATION_STATUSES)(
    'classifies %s as active only',
    (status) => {
      expect(isActiveApplicationStatus(status)).toBe(true);
      expect(isClosedApplicationStatus(status)).toBe(false);
    },
  );

  it.each(CLOSED_APPLICATION_STATUSES)(
    'classifies %s as closed only',
    (status) => {
      expect(isActiveApplicationStatus(status)).toBe(false);
      expect(isClosedApplicationStatus(status)).toBe(true);
    },
  );
});

describe('transitions from active statuses', () => {
  it('covers all 28 combinations: 15 allowed and 13 denied', () => {
    expect(activeTransitionCases).toHaveLength(28);
    expect(activeTransitionCases.filter(({ allowed }) => allowed)).toHaveLength(
      15,
    );
    expect(
      activeTransitionCases.filter(({ allowed }) => !allowed),
    ).toHaveLength(13);
  });

  it.each(activeTransitionCases)(
    '$from -> $to: $allowed',
    ({ from, to, allowed }) => {
      expect(canTransitionApplicationStatus(from, to)).toBe(allowed);
    },
  );
});

describe('correction from closed statuses', () => {
  it.each(validClosureHistories)(
    'corrects %s -> %s back to the previous active status only',
    (fromStatus, toStatus) => {
      const history = { fromStatus, toStatus };
      for (const target of APPLICATION_STATUSES) {
        expect(canTransitionApplicationStatus(toStatus, target, history)).toBe(
          target === fromStatus,
        );
      }
    },
  );

  it.each(CLOSED_APPLICATION_STATUSES)(
    'denies every target from %s without latest history',
    (current) => {
      for (const target of APPLICATION_STATUSES) {
        expect(canTransitionApplicationStatus(current, target)).toBe(false);
        expect(canTransitionApplicationStatus(current, target, null)).toBe(
          false,
        );
      }
    },
  );

  it('denies correction if the latest history does not enter the current closed status', () => {
    expect(
      canTransitionApplicationStatus('ACCEPTED', 'DOC_PASSED', {
        fromStatus: 'DOC_PASSED',
        toStatus: 'REJECTED',
      }),
    ).toBe(false);
    expect(
      canTransitionApplicationStatus('ACCEPTED', 'DOC_PASSED', {
        fromStatus: 'DOC_PASSED',
        toStatus: 'INTERVIEW',
      }),
    ).toBe(false);
  });

  it('denies correction when latest history has no previous active status', () => {
    expect(
      canTransitionApplicationStatus('REJECTED', 'APPLIED', {
        fromStatus: null,
        toStatus: 'REJECTED',
      }),
    ).toBe(false);
    expect(
      canTransitionApplicationStatus('REJECTED', 'ACCEPTED', {
        fromStatus: 'ACCEPTED',
        toStatus: 'REJECTED',
      }),
    ).toBe(false);
  });

  it('uses only the latest history after repeated closures and corrections', () => {
    const earlier = { fromStatus: 'DOC_PASSED', toStatus: 'REJECTED' } as const;
    const latest = { fromStatus: 'INTERVIEW', toStatus: 'REJECTED' } as const;

    expect(
      canTransitionApplicationStatus('REJECTED', earlier.fromStatus, latest),
    ).toBe(false);
    expect(
      canTransitionApplicationStatus('REJECTED', latest.fromStatus, latest),
    ).toBe(true);
  });
});
