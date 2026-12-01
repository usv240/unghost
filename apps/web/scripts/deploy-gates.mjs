// The deploy gates (spec 04 task 10.1 stub; task 10.2 implements them). Pure functions over the
// build config and what the workflow knows, each returning { ok, reason }.
// Validates: 04:16.8, 04:16.9, 04:19.15.

export function checkRepositoryUrl(_config, _serverUrl, _repository) {
  throw new Error("NotImplemented");
}

export function checkEngineBudget(_config, _decisionsDir, _sslStubInPlace) {
  throw new Error("NotImplemented");
}
