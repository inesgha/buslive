import { hash, verify } from '@node-rs/argon2';
import { Injectable } from '@nestjs/common';

/** Hachage des mots de passe avec argon2id (native, via @node-rs/argon2). */
@Injectable()
export class PasswordService {
  hash(password: string): Promise<string> {
    return hash(password);
  }

  verify(hash: string, password: string): Promise<boolean> {
    return verify(hash, password).catch(() => false);
  }
}
