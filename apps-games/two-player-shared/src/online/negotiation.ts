export async function completes(operation: Promise<void>) {
  let timer = 0;
  try {
    const timeout = new Promise<false>((resolve) => {
      timer = window.setTimeout(() => resolve(false), 4500);
    });
    return await Promise.race([operation.then(() => true), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
