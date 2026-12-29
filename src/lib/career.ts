import career from '../data/career.json';

export const appointments = career.filter((item) => item.type !== 'Education');
export const education = career.filter((item) => item.type === 'Education');
