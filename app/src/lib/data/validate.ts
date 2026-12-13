import validateSchema from './cellar-validator.js'
import type { Cellar } from './types'

export function validate(cellar: Cellar): { valid: true } | { valid: false; errors: string } {
	const valid = validateSchema(cellar)
	if (valid) {
		return { valid: true }
	}
	const errors = validateSchema.errors?.map((e) => `${e.instancePath} ${e.message}`).join('; ')
	return { valid: false, errors: errors ?? 'Unknown validation error' }
}
