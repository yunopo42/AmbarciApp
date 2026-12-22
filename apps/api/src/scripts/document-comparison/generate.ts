// Kurgu irsaliyelerin görüntülerini ve etiketlerini üretir (#112). Görüntüyü başsız Chrome çizer; Chrome'la DevTools
// protokolü üzerinden Node'un kendi WebSocket'iyle konuşulur: görüntü üretmek için ayrı bir paket gerekmez.
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { MAX_DOCUMENT_IMAGE_BASE64_LENGTH } from '@ambarci/shared';

import { imagesDirectory, labelOf, labelsFile } from './labels.js';
import type { LabelSet } from './labels.js';
import { PHOTO_HEIGHT, PHOTO_WIDTH, photoHtml } from './render.js';
import { SAMPLE_DOCUMENTS } from './sample-documents.js';

/** Telefonun kayıt kalitesi (apps/mobile/src/documents/pick-image.ts): 0,7. */
const JPEG_QUALITY = 70;

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

interface DevToolsReply {
  id?: number;
  result?: Record<string, unknown>;
  error?: { message: string };
}

/** DevTools protokolünün gereken kadarı: komut gönder, aynı kimlikli cevabı bekle. */
class DevToolsPage {
  private nextId = 1;
  private readonly pending = new Map<number, (reply: DevToolsReply) => void>();

  private constructor(private readonly socket: WebSocket) {
    socket.addEventListener('message', (event) => {
      const reply = JSON.parse(String(event.data)) as DevToolsReply;
      if (reply.id !== undefined) {
        this.pending.get(reply.id)?.(reply);
        this.pending.delete(reply.id);
      }
    });
  }

  static async connect(url: string): Promise<DevToolsPage> {
    const socket = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), { once: true });
      socket.addEventListener('error', () => reject(new Error('Chrome bağlantısı kurulamadı.')), { once: true });
    });
    return new DevToolsPage(socket);
  }

  async send(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    const reply = await new Promise<DevToolsReply>((resolve) => {
      this.pending.set(id, resolve);
      this.socket.send(JSON.stringify({ id, method, params }));
    });
    if (reply.error) {
      throw new Error(`Chrome ${method}: ${reply.error.message}`);
    }
    return reply.result ?? {};
  }

  close(): void {
    this.socket.close();
  }
}

async function openPage(profile: string): Promise<DevToolsPage> {
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 100 && !existsSync(portFile); attempt += 1) {
    await delay(100);
  }
  if (!existsSync(portFile)) {
    throw new Error('Chrome 10 saniyede açılmadı.');
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0]?.trim();
  const response = await fetch(`http://127.0.0.1:${port}/json/list`);
  const targets = (await response.json()) as { type: string; webSocketDebuggerUrl: string }[];
  const page = targets.find((target) => target.type === 'page');
  if (!page) {
    throw new Error('Chrome sayfası bulunamadı.');
  }
  return DevToolsPage.connect(page.webSocketDebuggerUrl);
}

async function stop(chrome: ChildProcess): Promise<void> {
  if (chrome.exitCode === null) {
    const exited = new Promise((resolve) => chrome.once('exit', resolve));
    chrome.kill();
    await exited;
  }
}

/** 18 görüntüyü ve etiket dosyasını yazar. Model çağrılmaz, ücretsizdir. */
export async function generateSamples(): Promise<void> {
  const executable = CHROME_PATHS.find((candidate) => candidate && existsSync(candidate));
  if (!executable) {
    throw new Error('Chrome bulunamadı. CHROME_PATH ile yolunu ver.');
  }
  mkdirSync(imagesDirectory, { recursive: true });
  const profile = mkdtempSync(path.join(tmpdir(), 'ambarci-belge-'));
  const chrome = spawn(
    executable,
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'],
    { stdio: 'ignore' },
  );
  try {
    const page = await openPage(profile);
    await page.send('Emulation.setDeviceMetricsOverride', {
      width: PHOTO_WIDTH,
      height: PHOTO_HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const { frameTree } = (await page.send('Page.getFrameTree')) as { frameTree: { frame: { id: string } } };
    for (const [index, document] of SAMPLE_DOCUMENTS.entries()) {
      await page.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: photoHtml(document, index) });
      // Yazı tipleri yüklenmeden çekilmesin.
      await page.send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
      const { data } = (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: JPEG_QUALITY })) as { data: string };
      if (data.length > MAX_DOCUMENT_IMAGE_BASE64_LENGTH) {
        throw new Error(`${document.id}: görüntü uygulamanın sınırından büyük.`);
      }
      writeFileSync(path.join(imagesDirectory, `${document.id}.jpg`), Buffer.from(data, 'base64'));
      console.log(`${document.id}  ${Math.round((data.length * 3) / 4 / 1024)} KB  ${document.description}`);
    }
    page.close();
  } finally {
    await stop(chrome);
    // Windows, Chrome kapandıktan kısa süre sonra dosyaları bırakır.
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }

  const labels: LabelSet = {
    source: 'Kurgu belgeler: gerçek irsaliye değil; firma adları uydurma, el yazısı bir yazı tipi, çekim koşulları bilgisayarda üretildi.',
    documents: SAMPLE_DOCUMENTS.map(labelOf),
  };
  writeFileSync(labelsFile, `${JSON.stringify(labels, null, 2)}\n`, 'utf8');
}
