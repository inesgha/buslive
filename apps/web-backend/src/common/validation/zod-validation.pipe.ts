import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import type { ZodSchema } from 'zod';

/** Valide le corps (ou le paramètre) de la requête avec un schéma zod. */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown): unknown {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const details = result.error.issues
        .map((issue) => `${issue.path.join('.') || '(corps)'} : ${issue.message}`)
        .join(' ; ');
      throw new BadRequestException(`Validation échouée — ${details}`);
    }
    return result.data;
  }
}
