import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.get<string>(
        'JWT_REFRESH_SECRET',
        'default-refresh-secret',
      ),
      ignoreExpiration: false,
      passReqToCallback: true,
    });
  }

  validate(
    req: Request,
    payload: { sub: string },
  ): { id: string; refreshToken: string } {
    const authHeader = req.get('authorization') ?? '';
    const refreshToken = authHeader.replace('Bearer ', '').trim();
    return { id: payload.sub, refreshToken };
  }
}
