const Settings = require('../../../lib/settings')

// The app_installations plugin needs GitHub Enterprise. Changing repo or suborg
// config files that don't use it must not require an enterprise.
describe('app_installations without an enterprise', () => {
  const repoChange = { owner: 'org', repo: '.github' }
  const suborgChange = { name: 'meta', path: '.github/suborgs/meta.yml' }
  const withApps = { app_installations: [{ app_slug: 'my-app' }] }

  const notFound = () => Object.assign(new Error('Not Found'), { status: 404 })

  // `files` maps a ref to the parsed content of the changed file at that ref;
  // a missing ref means the file does not exist there.
  const createSettings = (files = {}, config = {}) => {
    const settings = Object.create(Settings.prototype)
    settings.ref = 'head'
    settings.repo = { owner: 'org', repo: 'admin' }
    settings.config = config
    settings.errors = []
    settings.results = []
    settings.nop = true
    settings.log = { debug: jest.fn(), info: jest.fn(), error: jest.fn() }
    settings.computeStripMap = jest.fn().mockReturnValue({})
    settings.isPluginDisabledAnywhere = jest.fn().mockReturnValue(false)
    settings.appendToResults = jest.fn()
    settings.loadYamlFromRef = jest.fn(async (path, ref) => {
      if (ref in files) return files[ref]
      throw notFound()
    })
    return settings
  }

  const sync = (settings, changes) =>
    settings.syncAppInstallations({ changedRepos: [], changedSubOrgs: [], baseRef: 'base', ...changes })

  describe.each([
    ['repo', { changedRepos: [repoChange] }, '.github/repos/.github.yml'],
    ['suborg', { changedSubOrgs: [suborgChange] }, '.github/suborgs/meta.yml']
  ])('when a %s config file changes', (_, changes, path) => {
    it.each([
      ['is added', { head: { repository: {} } }],
      ['is modified', { head: { repository: {} }, base: { repository: {} } }],
      ['is deleted', { base: { repository: {} } }],
      ['has an empty app_installations list', { head: { app_installations: [] } }]
    ])('does not report an error if the file %s without app_installations', async (_, files) => {
      const settings = createSettings(files)

      await sync(settings, changes)

      expect(settings.loadYamlFromRef).toHaveBeenCalledWith(path, 'head')
      expect(settings.errors).toEqual([])
      expect(settings.appendToResults).not.toHaveBeenCalled()
    })

    it.each([
      ['adds', { head: withApps, base: {} }],
      ['removes', { head: {}, base: withApps }],
      ['deletes the file declaring', { base: withApps }]
    ])('reports an error if the change %s app_installations', async (_, files) => {
      const settings = createSettings(files)

      await sync(settings, changes)

      expect(settings.errors).toHaveLength(1)
      expect(settings.errors[0].msg).toMatch('enterprise slug not available')
    })
  })

  it('reports an error if app_installations is configured at the org level', async () => {
    const settings = createSettings({ head: {} }, withApps)

    await sync(settings, { changedRepos: [repoChange] })

    expect(settings.errors).toHaveLength(1)
  })

  it('reports an error if a changed file cannot be loaded', async () => {
    const settings = createSettings()
    settings.loadYamlFromRef.mockRejectedValue(Object.assign(new Error('Server Error'), { status: 500 }))

    await sync(settings, { changedRepos: [repoChange] })

    expect(settings.errors).toHaveLength(1)
  })
})
