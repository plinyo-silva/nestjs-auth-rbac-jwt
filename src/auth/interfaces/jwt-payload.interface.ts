export interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
}

export interface RequestUser {
  id: string;
  email: string;
  roles: string[];
}
