import React, { act } from 'react';
import { apiUrl } from './config/api';
import { createRoot } from 'react-dom/client';
import App from './App';
import Dashboard from './pages/Dashboard';
import Classifier from './pages/Classifier';
import Records from './pages/Records';
import Statistics from './pages/Statistics';
import Categories from './pages/Categories';

jest.mock('recharts', () => {
  const Chart = () => null;
  return {
    ResponsiveContainer: Chart, BarChart: Chart, Bar: Chart, PieChart: Chart,
    Pie: Chart, Cell: Chart, XAxis: Chart, YAxis: Chart, CartesianGrid: Chart,
    Tooltip: Chart, Legend: Chart, LineChart: Chart, Line: Chart,
  };
});

// Opt into the router's future flags in jsdom without changing the application.
jest.mock('react-router-dom', () => {
  const router = jest.requireActual('react-router-dom');
  return {
    ...router,
    BrowserRouter: ({ children }) => (
      <router.BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        {children}
      </router.BrowserRouter>
    ),
  };
});

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const originalFetch = global.fetch;
const api = apiUrl('/api');
const response = (data, status = 200) => ({
  ok: status >= 200 && status < 300, status, json: async () => data,
});
let container;
let root;
const find = selector => container.querySelector(selector);

beforeEach(() => {
  global.fetch = jest.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  global.fetch = originalFetch;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function render(element) {
  await act(async () => root.render(element));
}

async function click(button) {
  await act(async () => button.click());
}

function type(name, value) {
  const input = find('[name="' + name + '"]');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

test('apiUrl respects REACT_APP_API_URL and strips trailing slashes', () => {
  const previous = process.env.REACT_APP_API_URL;
  try {
    process.env.REACT_APP_API_URL = 'https://example.test/base///';
    jest.isolateModules(() => {
      const { apiUrl } = require('./config/api');
      expect(apiUrl('/api/health')).toBe('https://example.test/base/api/health');
      expect(apiUrl('api/health')).toBe('https://example.test/base/api/health');
    });
  } finally {
    if (previous === undefined) delete process.env.REACT_APP_API_URL;
    else process.env.REACT_APP_API_URL = previous;
  }
});

function mockDashboard(health = 200) {
  global.fetch.mockImplementation(async url => {
    if (url === api + '/health') return response({}, health);
    if (url === api + '/statistics') return response({
      total_waste_processed: 0, organic_count: 0, plastic_count: 0,
      paper_count: 0, metal_count: 0, glass_count: 0, other_count: 0,
    });
    if (url === api + '/waste-by-type') return response([]);
    throw new Error('Unexpected URL ' + url);
  });
}

test('App changes from online to offline when the next health check fails', async () => {
  jest.useFakeTimers();
  mockDashboard();
  await render(<App />);
  expect(global.fetch).toHaveBeenCalledWith(api + '/health', { signal: expect.any(AbortSignal) });
  expect(find('header .health-status').textContent).toBe('System Online');
  expect(find('.health-indicator.healthy')).toBeTruthy();
  mockDashboard(503);
  await act(async () => { jest.advanceTimersByTime(30000); });
  expect(find('header .health-status').textContent).toBe('System Offline');
  expect(find('.health-indicator.unhealthy')).toBeTruthy();
});

test('Dashboard renders seven zero counts and an empty composition', async () => {
  mockDashboard();
  await render(<Dashboard />);
  expect(find('.alert-error')).toBeNull();
  expect(Array.from(container.querySelectorAll('.stat-value'), el => el.textContent))
    .toEqual(Array(7).fill('0'));
  expect(find('.empty-state').textContent).toContain('No data available yet');
});

function chooseFile(file) {
  const input = find('#image-input');
  // jsdom does not populate the native file picker or its fake path.
  Object.defineProperties(input, {
    files: { configurable: true, value: [file] },
    value: { configurable: true, writable: true, value: 'C:/fakepath/' + file.name },
  });
  act(() => { input.dispatchEvent(new Event('change', { bubbles: true })); });
}

test('Classifier opens the picker by click, Enter and Space', async () => {
  await render(<Classifier />);
  const picker = jest.spyOn(find('#image-input'), 'click').mockImplementation(() => {});
  const zone = find('.dropzone[role="button"]');
  expect(zone.tabIndex).toBe(0);
  await click(zone);
  for (const key of ['Enter', ' ']) {
    zone.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  }
  expect(picker).toHaveBeenCalledTimes(3);
});

test('Classifier rejects invalid extensions and oversized files locally', async () => {
  await render(<Classifier />);
  chooseFile(new File(['text'], 'bad.txt'));
  expect(find('.alert-error').textContent).toContain('PNG');
  expect(find('#image-input').value).toBe('');
  const big = new File(['image'], 'large.png');
  Object.defineProperty(big, 'size', { value: 16 * 1024 * 1024 + 1 });
  chooseFile(big);
  expect(find('.alert-error').textContent).toContain('16MB');
  expect(find('#image-input').value).toBe('');
  expect(global.fetch).not.toHaveBeenCalled();
});

test('Classifier uploads the chosen image and clears the picker on success', async () => {
  global.fetch.mockResolvedValue(response({
    waste_type: 'glass', confidence: 0.9, record_id: 5, recommendations: {},
  }));
  await render(<Classifier />);
  chooseFile(new File(['image'], 'bottle.PNG', { type: 'image/png' }));
  expect(find('#image-input').value).toContain('bottle.PNG');
  await click(find('button[type="submit"]'));
  expect(global.fetch).toHaveBeenCalledWith(api + '/classify', expect.objectContaining({ method: 'POST' }));
  expect(global.fetch.mock.calls[0][1].body.get('image').name).toBe('bottle.PNG');
  expect(find('.alert-success').textContent).toContain('Successfully classified');
  expect(find('#image-input').value).toBe('');
  expect(find('.dropzone').textContent).not.toContain('bottle.PNG');
});

test('Classifier accepts drops and shows the backend error without losing the file', async () => {
  global.fetch.mockResolvedValue(response({ error: 'Unreadable upload' }, 400));
  await render(<Classifier />);
  const zone = find('.dropzone');
  act(() => { zone.dispatchEvent(new Event('dragover', { bubbles: true })); });
  expect(zone.classList.contains('dropzone-active')).toBe(true);
  const drop = new Event('drop', { bubbles: true, cancelable: true });
  drop.dataTransfer = { files: [new File(['image'], 'leaf.webp', { type: 'image/webp' })] };
  act(() => { zone.dispatchEvent(drop); });
  expect(drop.defaultPrevented).toBe(true);
  expect(zone.classList.contains('dropzone-active')).toBe(false);
  await click(find('button[type="submit"]'));
  expect(global.fetch.mock.calls[0][1].body.get('image').name).toBe('leaf.webp');
  expect(find('.alert-error').textContent).toContain('Unreadable upload');
  expect(zone.textContent).toContain('leaf.webp');
});

test('Records preserves zero weight and distinguishes each status, including missing data', async () => {
  const statuses = ['pending', 'processed', 'sorted', null];
  global.fetch.mockResolvedValue(response({
    records: statuses.map((status, id) => ({
      id, status, timestamp: '2026-01-01', weight: 0, confidence: null, waste_type: null,
    })),
  }));
  await render(<Records />);
  const rows = container.querySelectorAll('tbody tr');
  expect(rows).toHaveLength(4);
  statuses.slice(0, 3).forEach((status, index) => {
    expect(rows[index].cells[4].textContent).toBe('0');
    expect(rows[index].cells[5].querySelector('.badge-' + status)).toBeTruthy();
  });
  expect(rows[3].cells[1].textContent).toBe('Other');
  expect(rows[3].cells[2].textContent).toBe('0%');
  expect(rows[3].cells[5].textContent).toBe('Unknown');
});

test('Records searches the server once on page 1 after navigating to page 2', async () => {
  global.fetch.mockResolvedValue(response({ pages: 2, records: [{ id: 1, waste_type: 'plastic' }] }));
  await render(<Records />);
  await click(find('.card:last-child button:last-child'));
  expect(global.fetch.mock.calls[1][0]).toBe(api + '/records?page=2&per_page=20');

  await act(async () => type('waste_type', ' pla '));
  expect(global.fetch).toHaveBeenCalledTimes(3);
  expect(global.fetch.mock.calls[2][0]).toBe(api + '/records?page=1&per_page=20&waste_type=pla');
  expect(container.textContent).toContain('Page 1 of 2');
});

test('Records clears previous rows when a search fails', async () => {
  global.fetch.mockResolvedValueOnce(response({ pages: 2, records: [{ id: 1, waste_type: 'plastic' }] }))
    .mockResolvedValueOnce(response({ error: 'Search failed' }, 500));
  await render(<Records />);
  expect(find('tbody tr')).toBeTruthy();

  await act(async () => type('waste_type', 'glass'));
  expect(find('.alert-error').textContent).toContain('Search failed');
  expect(find('tbody tr')).toBeNull();
  expect(container.textContent).not.toContain('Page 1 of 2');
});

test('Statistics shows the empty state for empty history', async () => {
  global.fetch.mockResolvedValue(response([]));
  await render(<Statistics />);
  expect(global.fetch).toHaveBeenCalledWith(api + '/statistics/history?days=7', { signal: expect.any(AbortSignal) });
  expect(find('.empty-state').textContent).toContain('No Statistics Yet');
});

test('Categories shows duplicate errors and clears them on Cancel', async () => {
  global.fetch.mockResolvedValueOnce(response([]))
    .mockResolvedValueOnce(response({ error: 'Category already exists' }, 409));
  await render(<Categories />);
  await click(find('button'));
  type('name', 'Organic');
  await click(find('button[type="submit"]'));
  expect(find('.alert-error').textContent).toContain('Category already exists');
  await click(find('form button[type="button"]'));
  expect(find('form')).toBeNull();
  expect(find('.alert-error')).toBeNull();
});

test('Categories rejects negative capacity and briefly confirms a valid zero capacity', async () => {
  jest.useFakeTimers();
  global.fetch.mockResolvedValueOnce(response([]))
    .mockResolvedValueOnce(response({}, 201)).mockResolvedValueOnce(response([]));
  await render(<Categories />);
  await click(find('button'));
  type('name', 'Textiles');
  type('bin_capacity', '-1');
  await click(find('button[type="submit"]'));
  expect(find('.alert-error').textContent).toContain('Bin capacity');
  expect(global.fetch).toHaveBeenCalledTimes(1);
  type('bin_capacity', '0');
  await click(find('button[type="submit"]'));
  expect(JSON.parse(global.fetch.mock.calls[1][1].body).bin_capacity).toBe(0);
  expect(find('.alert-error')).toBeNull();
  expect(find('.alert-success')).toBeTruthy();
  act(() => { jest.advanceTimersByTime(3000); });
  expect(find('.alert-success')).toBeNull();
});
