import { expect, it } from 'vitest';
import { nextSteps } from '../src/components/NextSteps';

it('groups the papers’ own sentences into next steps, without medicine doses', () => {
  const text = `Your x-rays did not show any fracture.
You can take tylenol 500mg every 6-8 hours for pain.
Do light activity like walking to prevent muscle spasms

Return to ED for weakness, numbness, severe headache, inability to walk
or any other concerns.
Pick up these medications at Example Pharmacy.
Follow up with your doctor within 7 days.`;
  const steps = nextSteps(text);
  expect(steps.warning).toEqual([
    'Return to ED for weakness, numbness, severe headache, inability to walk or any other concerns.',
  ]);
  expect(steps.followUp).toEqual(['Follow up with your doctor within 7 days.']);
  expect(steps.pharmacy).toEqual(['Pick up these medications at Example Pharmacy.']);
  expect(steps.selfCare[0]).toMatch(/^Do light activity like walking/);
  expect(JSON.stringify(steps)).not.toMatch(/500mg/);
});

it('treats "follow up … if symptoms worsen" as a follow-up', () => {
  const steps = nextSteps(
    'Follow up with EMERGENCY - PAVILION if symptoms worsen.\nReturn to ED for chest pain.',
  );
  expect(steps.followUp).toEqual(['Follow up with EMERGENCY - PAVILION if symptoms worsen.']);
  expect(steps.warning).toEqual(['Return to ED for chest pain.']);
});
