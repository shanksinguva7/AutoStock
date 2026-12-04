/**
 * Runs a script's main function from the command line.
 * A failure is printed and turns into a non-zero exit code instead of an unhandled rejection.
 */
export async function runScript(main: () => Promise<void>): Promise<void> {
  try {
    await main();
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  }
}
