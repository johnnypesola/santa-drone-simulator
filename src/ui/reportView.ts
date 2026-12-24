import { byId, bySelector } from '../core/dom';
import type { Report } from '../endings/reports';

const create = (tag: string, text: string | number) => {
  const element = document.createElement(tag);
  element.textContent = String(text);
  return element;
};

/** Fills in the paper at the end of a game, and shows it. */
export function showReport(report: Report, won: boolean) {
  const paper = byId('end');
  paper.classList.toggle('won', won);
  bySelector(paper, '.kind').textContent = report.kind;
  bySelector(paper, 'h1').textContent = report.title;
  bySelector(paper, 'dl').replaceChildren(
    ...report.rows.flatMap(([label, value]) => [create('dt', label), create('dd', value)]),
  );
  bySelector(paper, 'ul').replaceChildren(...report.items.map((item) => create('li', item)));
  bySelector(paper, 'blockquote').replaceChildren(
    create('div', report.quote && `"${report.quote}"`),
    create('span', report.by),
  );
  byId('rank').replaceChildren(...(report.rank ? [create('small', 'Rank'), report.rank] : []));
  paper.hidden = false;
  paper.scrollTop = 0;
  byId('again').focus({ preventScroll: true });
}
