import { Module } from '@nestjs/common';
import { AuthModule } from '../common/auth/auth.module.js';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [AuthModule],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository],
})
export class OAuthModule {}
