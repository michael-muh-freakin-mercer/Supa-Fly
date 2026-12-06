import type { ProfileAnswers, QuestionId } from '@/validations/ProfileValidation';
import { QUESTIONS } from '@/validations/ProfileValidation';

/**
 * Narrows a route segment to a question id.
 * @param value - The segment.
 * @returns Whether it names a question.
 */
export const isQuestionId = (value: string): value is QuestionId =>
  QUESTIONS.some((question) => question === value);

/**
 * Finds the first question not answered yet, in the order they're asked.
 * @param answers - The answers so far.
 * @returns The question, or undefined once every one is answered.
 */
export const firstUnanswered = (answers: ProfileAnswers) =>
  QUESTIONS.find((question) => answers[question] === undefined);

/**
 * Counts the questions answered.
 * @param answers - The answers so far.
 * @returns How many are answered.
 */
export const answeredCount = (answers: ProfileAnswers) =>
  QUESTIONS.filter((question) => answers[question] !== undefined).length;
