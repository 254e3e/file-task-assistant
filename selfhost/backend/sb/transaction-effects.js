// Register notifications while saving, but never send them before the transaction commits.
const pending = new WeakMap();
export function afterCommit(conn, task) {
  const tasks = pending.get(conn) || [];
  tasks.push(task);
  pending.set(conn, tasks);
}
export function takeCommitEffects(conn) {
  const tasks = pending.get(conn) || [];
  pending.delete(conn);
  return tasks;
}