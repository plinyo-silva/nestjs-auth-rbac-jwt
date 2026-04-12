import * as argon2 from 'argon2';

/** Argon2id is the recommended variant per OWASP:
 *  - memoryCost: 64 MB  (OWASP recommends ≥ 19 MB; NIST recommends ≥ 64 MB)
 *  - timeCost:   3 iterations
 *  - parallelism: 4 threads
 */
export const ARGON2_OPTIONS: argon2.Options & { raw?: false } = {
  type: argon2.argon2id,
  memoryCost: 2 ** 16, // 64 MB
  timeCost: 3,
  parallelism: 4,
};
