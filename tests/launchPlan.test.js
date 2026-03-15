const fs = require('fs');
const path = require('path');

describe('Launch Announcement Plan', () => {
  let content;

  beforeAll(() => {
    const filePath = path.join(__dirname, '..', 'LAUNCH_PLAN.md');
    content = fs.readFileSync(filePath, 'utf8');
  });

  test('LAUNCH_PLAN.md exists', () => {
    const filePath = path.join(__dirname, '..', 'LAUNCH_PLAN.md');
    expect(fs.existsSync(filePath)).toBe(true);
  });

  test('contains pre-launch phase', () => {
    expect(content).toMatch(/Pre-Launch/i);
  });

  test('contains launch day phase', () => {
    expect(content).toMatch(/Launch Day/i);
  });

  test('contains post-launch phase', () => {
    expect(content).toMatch(/Post-Launch/i);
  });

  test('contains social media channels', () => {
    expect(content).toMatch(/Twitter|Discord|Reddit/i);
  });

  test('contains success criteria', () => {
    expect(content).toMatch(/Success Criteria/i);
  });

  test('contains contingency plans', () => {
    expect(content).toMatch(/Contingency/i);
  });

  test('contains links section', () => {
    expect(content).toMatch(/Key Links/i);
  });

  test('covers at least 4 weeks of pre-launch content', () => {
    expect(content).toMatch(/Week 4/i);
    expect(content).toMatch(/Week 3/i);
    expect(content).toMatch(/Week 2/i);
    expect(content).toMatch(/Week 1/i);
  });

  test('mentions announcement broadcast method', () => {
    expect(content).toMatch(/announce|post|broadcast/i);
  });
});
