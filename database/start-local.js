import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';

const { DUMPYCATS_PGCTL: pgCtl, DUMPYCATS_PGDATA: data } = process.env;
if (pgCtl && data) {
  const options = { windowsHide: true, stdio: 'ignore' };
  const status = spawnSync(pgCtl, ['-D', data, 'status'], options);
  if (status.status === 3) {
    const log = join(dirname(data), 'postgres.log');
    const start = spawnSync(pgCtl, ['-D', data, '-l', log, '-w', 'start'], options);
    if (start.status !== 0) {
      console.error('Не удалось запустить PostgreSQL. Журнал запуска:', log);
      process.exitCode = 1;
    }
  } else if (status.status !== 0) {
    console.error('Проверьте пути DUMPYCATS_PGCTL и DUMPYCATS_PGDATA в .env.');
    process.exitCode = 1;
  }
}
