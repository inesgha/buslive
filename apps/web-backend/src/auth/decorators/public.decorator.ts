import { SetMetadata } from '@nestjs/common';

/** Marque une route comme publique (contourne JwtAuthGuard global). */
export const IS_PUBLIC = 'isPublic';
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC, true);
