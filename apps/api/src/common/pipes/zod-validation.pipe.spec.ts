import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { ZodValidationPipe } from './zod-validation.pipe';

const createFamilySchema = z.object({
  name: z.string().min(2),
});

describe('ZodValidationPipe', () => {
  it('returns the schema-parsed payload when validation succeeds', () => {
    const schema = z.object({
      name: z.string().trim(),
    });
    const pipe = new ZodValidationPipe(schema);

    const result = pipe.transform({ name: '  Famille Dupont  ' });

    expect(result).toEqual({ name: 'Famille Dupont' });
  });

  it('throws a 400 BadRequestException with a structured VALIDATION_ERROR payload', () => {
    const pipe = new ZodValidationPipe(createFamilySchema);

    let error: unknown;
    try {
      pipe.transform({ name: 'A' });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(BadRequestException);
    const exception = error as BadRequestException;
    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Invalid request payload',
      issues: {
        name: ['String must contain at least 2 character(s)'],
      },
    });
  });

  it('reports every invalid field in the issues map', () => {
    const schema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
    });
    const pipe = new ZodValidationPipe(schema);

    let error: unknown;
    try {
      pipe.transform({ name: 'A', email: 'not-an-email' });
    } catch (caught) {
      error = caught;
    }

    const response = (error as BadRequestException).getResponse() as {
      issues: Record<string, string[]>;
    };
    expect(Object.keys(response.issues).sort()).toEqual(['email', 'name']);
  });
});
