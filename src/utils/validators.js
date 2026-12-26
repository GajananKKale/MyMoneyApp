const { z } = require('zod');
const { HttpError } = require('./httpError');

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const isObjectId = (v) => typeof v === 'string' && OBJECT_ID.test(v);

const objectId = z.string().refine(isObjectId, 'Invalid id');

function assertId(id) {
  if (!isObjectId(id)) throw new HttpError(400, 'Invalid id');
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { objectId, assertId, isObjectId, escapeRegex, z };
