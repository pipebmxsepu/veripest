const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const ts = require("typescript")

const root = path.resolve(__dirname, "../..")
const company = "aaaaaaa1-1111-4111-8111-111111111111"
const other = "aaaaaaa2-1111-4111-8111-111111111111"
const executionId = "aaaaaaa3-1111-4111-8111-111111111111"
const object = "aaaaaaa4-1111-4111-8111-111111111111.pdf"
const ownPath = `${company}/${executionId}/${object}`
const bucket = "service-documents"
let signing = []
let legacy = []
let context
let signingError = false

function load(relative, modules) {
  const source = fs.readFileSync(path.join(root, relative), "utf8")
  const javascript = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  vm.runInNewContext(javascript, {
    exports, Response,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`)
      return modules[name]
    },
  })
  return exports
}

const { ownsServiceDocumentPath } = load("lib/service-documents-server.ts", {
  "server-only": {},
  "@/lib/supabase/server": {},
  "@/lib/service-document-file": {},
})

const { GET } = load("app/api/service-documents/[executionId]/[kind]/route.ts", {
  "@/lib/service-document-file": { SERVICE_DOCUMENT_BUCKET: bucket },
  "@/lib/service-documents-server": {
    ownsServiceDocumentPath,
    getServiceDocumentContext: async () => context,
    readServicePdf: async (_client, objectPath, url) => {
      legacy.push({ objectPath, url })
      return new Blob(["%PDF-1.4 fixture"])
    },
  },
})

const supabase = {
  storage: {
    from(actualBucket) {
      assert.equal(actualBucket, bucket)
      return {
        async createSignedUrl(objectPath, duration) {
          signing.push({ objectPath, duration })
          if (signingError) return { data: null, error: new Error("Fixture error") }
          return { data: { signedUrl: "https://storage.example.invalid/private.pdf?token=fixture" } }
        },
      }
    },
  },
}

const request = (kind = "certificate") => GET(new Request("https://app.example.invalid"), {
  params: Promise.resolve({ executionId, kind }),
})

async function run() {
  assert.equal((await request()).status, 404)
  assert.equal(signing.length, 0)

  context = { companyId: company, supabase, execution: { certificate_object_path: ownPath } }
  const ok = await request()
  assert.equal(ok.status, 303)
  assert.equal(ok.headers.get("cache-control"), "private, no-store")
  assert.equal(ok.headers.get("referrer-policy"), "no-referrer")
  assert.deepEqual(signing, [{ objectPath: ownPath, duration: 60 }])

  signing = []
  context.income = { invoice_object_path: `${other}/${executionId}/${object}` }
  assert.equal((await request("invoice")).status, 404)
  assert.equal(signing.length, 0)

  context.income = { invoice_object_path: ownPath }
  signingError = true
  assert.equal((await request("invoice")).status, 404)
  assert.equal(legacy.length, 0)
  signingError = false

  context.execution = { certificate_url: "https://storage.example.invalid/legacy.pdf" }
  assert.equal((await request()).status, 200)
  assert.deepEqual(legacy, [{ objectPath: null, url: context.execution.certificate_url }])
  console.log("OK: sesión ausente, ruta de otra empresa, firma de 60 s, error y ruta histórica.")
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
