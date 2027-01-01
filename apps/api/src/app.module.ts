import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ApplicationModule } from './application/application.module.js';
import { ApplicationDeletionModule } from './application-deletion/application-deletion.module.js';
import { CertificationModule } from './certification/certification.module.js';
import { CoverLetterModule } from './cover-letter/cover-letter.module.js';
import { ExperienceModule } from './experience/experience.module.js';
import { GapAnalysisModule } from '@/gap-analysis/gap-analysis.module.js';
import { GapAnalysisService } from '@/gap-analysis/gap-analysis.service.js';
import { HealthResolver } from './health.resolver.js';
import { AuthModule } from './common/auth/auth.module.js';
import type { Request, Response } from 'express';
import type { GqlContext } from './common/gql-context.js';
import { LoaderFactory } from './common/loaders/loader.factory.js';
import { LoadersModule } from './common/loaders/loaders.module.js';
import { ScheduleModule } from './schedule/schedule.module.js';
import { DbModule } from './db/db.module.js';
import { UserModule } from './user/user.module.js';
import { env } from './env.js';
import { OAuthModule } from './auth/oauth.module.js';

@Module({
  imports: [
    AuthModule,
    OAuthModule,
    DbModule,
    UserModule,
    ApplicationModule,
    ApplicationDeletionModule,
    CoverLetterModule,
    ExperienceModule,
    CertificationModule,
    ScheduleModule,
    LoadersModule,
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      imports: [LoadersModule, GapAnalysisModule],
      inject: [LoaderFactory, GapAnalysisService],
      useFactory: (factory: LoaderFactory, gaps: GapAnalysisService) => ({
        autoSchemaFile: env.NODE_ENV === 'production' ? true : 'schema.gql',
        sortSchema: true,
        context: ({
          req,
          res,
        }: {
          req: Request;
          res: Response;
        }): GqlContext => ({ req, res, loaders: factory.create(gaps) }),
        formatError: (err) => {
          const code = err.extensions?.code as string | undefined;
          const known = code && code !== 'INTERNAL_SERVER_ERROR';
          if (!known) console.error(err);
          return {
            message: known ? err.message : '서버 오류가 발생했습니다.',
            extensions: {
              code: known ? code : 'INTERNAL_SERVER_ERROR',
              ...(err.extensions?.fieldErrors
                ? { fieldErrors: err.extensions.fieldErrors }
                : {}),
              ...(code === 'AI_CONSENT_REQUIRED'
                ? { requiredVersion: err.extensions?.requiredVersion }
                : {}),
              ...(code === 'AI_QUOTA_EXCEEDED'
                ? {
                    quotaLimit: err.extensions?.quotaLimit,
                    quotaUsed: err.extensions?.quotaUsed,
                    quotaResetAt: err.extensions?.quotaResetAt,
                  }
                : {}),
              ...(code === 'CONFLICT' &&
              typeof err.extensions?.existingId === 'string'
                ? { existingId: err.extensions.existingId }
                : {}),
            },
          };
        },
      }),
    }),
  ],
  providers: [HealthResolver],
})
export class AppModule {}
