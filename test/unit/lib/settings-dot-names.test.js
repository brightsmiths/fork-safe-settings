const Settings = require('../../../lib/settings')

// Repositories such as `.github` or `my.site` have dots in their names.
describe('config files for repositories with dots in their names', () => {
  it.each(['.github', 'my.site', 'api'])('detects a change to repos/%s.yml', (name) => {
    expect(Settings.REPO_PATTERN.test(`.github/repos/${name}.yml`)).toBe(true)
  })

  it.each(['.github', 'my.site', 'api'])('detects a change to suborgs/%s.yml', (name) => {
    expect(Settings.SUB_ORG_PATTERN.test(`.github/suborgs/${name}.yml`)).toBe(true)
  })

  it('does not treat other files as repo configs', () => {
    expect(Settings.REPO_PATTERN.test('.github/settings.yml')).toBe(false)
    expect(Settings.REPO_PATTERN.test('.github/repos/nested/api.yml')).toBe(false)
  })

  it.each([
    ['.github.yml', '.github'],
    ['my.site.yml', 'my.site'],
    ['my.site.yaml', 'my.site']
  ])('loads %s on a suborg change using the repo name %s', async (file, repoName) => {
    const settings = Object.create(Settings.prototype)
    settings.log = { debug: jest.fn(), error: jest.fn() }
    settings.suborgChange = true
    settings.subOrgConfigs = { [repoName]: { source: 'suborg' } }
    settings.getRepoConfigMap = jest.fn().mockResolvedValue([{ name: file, path: `.github/repos/${file}` }])
    settings.loadYaml = jest.fn().mockResolvedValue({ repository: {} })

    const configs = await settings.getRepoConfigs()

    expect(Object.keys(configs)).toEqual([file])
  })
})
