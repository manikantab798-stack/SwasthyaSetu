// Makes every JSON response use "id" instead of "_id"/"__v" so the React app needs no changes.
export default function jsonPlugin(schema) {
  schema.set('toJSON', {
    virtuals: false,
    versionKey: false,
    transform: (_doc, ret) => { ret.id = String(ret._id); delete ret._id; delete ret.password; return ret; },
  });
}
