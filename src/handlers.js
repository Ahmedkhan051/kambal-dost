"use strict";

/**
 * Kambal Dost — Lambda API handlers
 * ---------------------------------
 * One Lambda function per route (see template.yaml):
 *   GET    /points        -> listPoints
 *   POST   /points        -> createPoint
 *   PUT    /points/{id}   -> updatePoint
 *   DELETE /points/{id}   -> deletePoint
 *
 * Data lives in a single DynamoDB table (partition key: id).
 * The AWS SDK for JavaScript v3 ships with the Node.js 20 Lambda
 * runtime, so no bundling step is needed for this skeleton.
 *
 * Point shape (same as the front-end in index.html):
 *   { id, name, area, address, blankets, priority, phone, status,
 *     createdAt, updatedAt }
 *   priority: "high" | "medium" | "low"
 *   status:   "pending" | "delivered"
 */

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  ScanCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
} = require("@aws-sdk/lib-dynamodb");
const { randomUUID } = require("crypto");

const TABLE_NAME = process.env.TABLE_NAME;
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const PRIORITIES = ["high", "medium", "low"];
const STATUSES = ["pending", "delivered"];

/* ---------------- helpers ---------------- */

function respond(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    },
    body: JSON.stringify(body),
  };
}

function parseBody(event) {
  if (!event || !event.body) return {};
  try {
    return JSON.parse(event.body);
  } catch (e) {
    return null; // signals invalid JSON
  }
}

/**
 * Validate + normalise an incoming point.
 * Returns { point } on success or { error } with a friendly message.
 * `partial: true` allows updating only some fields.
 */
function validatePoint(input, partial) {
  const point = {};

  const requiredText = ["name", "area", "address"];
  for (const field of requiredText) {
    if (input[field] === undefined) {
      if (!partial) return { error: `Missing required field: ${field}` };
      continue;
    }
    const value = String(input[field]).trim();
    if (!value) return { error: `Field cannot be empty: ${field}` };
    if (value.length > 300) return { error: `Field too long: ${field}` };
    point[field] = value;
  }

  if (input.blankets === undefined) {
    if (!partial) return { error: "Missing required field: blankets" };
  } else {
    const blankets = Number(input.blankets);
    if (!Number.isInteger(blankets) || blankets < 1 || blankets > 10000) {
      return { error: "blankets must be a whole number between 1 and 10000" };
    }
    point.blankets = blankets;
  }

  if (input.priority !== undefined) {
    if (!PRIORITIES.includes(input.priority)) {
      return { error: `priority must be one of: ${PRIORITIES.join(", ")}` };
    }
    point.priority = input.priority;
  } else if (!partial) {
    point.priority = "medium";
  }

  if (input.status !== undefined) {
    if (!STATUSES.includes(input.status)) {
      return { error: `status must be one of: ${STATUSES.join(", ")}` };
    }
    point.status = input.status;
  } else if (!partial) {
    point.status = "pending";
  }

  if (input.phone !== undefined) {
    point.phone = String(input.phone).trim().slice(0, 20);
  } else if (!partial) {
    point.phone = "";
  }

  return { point };
}

/* ---------------- handlers ---------------- */

/** GET /points — list all delivery points (drive-scale data, one scan). */
exports.listPoints = async () => {
  try {
    const result = await ddb.send(new ScanCommand({ TableName: TABLE_NAME }));
    const items = (result.Items || []).sort((a, b) =>
      String(a.area).localeCompare(String(b.area))
    );
    return respond(200, { points: items, count: items.length });
  } catch (err) {
    console.error("listPoints failed", err);
    return respond(500, { error: "Could not load points. Please retry." });
  }
};

/** POST /points — create a new delivery point. */
exports.createPoint = async (event) => {
  const input = parseBody(event);
  if (input === null) return respond(400, { error: "Request body must be valid JSON." });

  const { point, error } = validatePoint(input, false);
  if (error) return respond(400, { error });

  const now = new Date().toISOString();
  const item = { id: randomUUID(), ...point, createdAt: now, updatedAt: now };

  try {
    await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
    return respond(201, { point: item });
  } catch (err) {
    console.error("createPoint failed", err);
    return respond(500, { error: "Could not save the point. Please retry." });
  }
};

/** PUT /points/{id} — update fields of an existing point (e.g. mark delivered). */
exports.updatePoint = async (event) => {
  const id = event && event.pathParameters && event.pathParameters.id;
  if (!id) return respond(400, { error: "Missing point id in the URL." });

  const input = parseBody(event);
  if (input === null) return respond(400, { error: "Request body must be valid JSON." });

  const { point, error } = validatePoint(input, true);
  if (error) return respond(400, { error });
  if (Object.keys(point).length === 0) {
    return respond(400, { error: "Nothing to update — send at least one field." });
  }

  point.updatedAt = new Date().toISOString();

  const names = {};
  const values = {};
  const sets = [];
  Object.entries(point).forEach(([key, value], i) => {
    names[`#f${i}`] = key;
    values[`:v${i}`] = value;
    sets.push(`#f${i} = :v${i}`);
  });

  try {
    const result = await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { id },
        UpdateExpression: "SET " + sets.join(", "),
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ConditionExpression: "attribute_exists(id)",
        ReturnValues: "ALL_NEW",
      })
    );
    return respond(200, { point: result.Attributes });
  } catch (err) {
    if (err && err.name === "ConditionalCheckFailedException") {
      return respond(404, { error: "Point not found." });
    }
    console.error("updatePoint failed", err);
    return respond(500, { error: "Could not update the point. Please retry." });
  }
};

/** DELETE /points/{id} — remove a delivery point. */
exports.deletePoint = async (event) => {
  const id = event && event.pathParameters && event.pathParameters.id;
  if (!id) return respond(400, { error: "Missing point id in the URL." });

  try {
    await ddb.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: { id },
        ConditionExpression: "attribute_exists(id)",
      })
    );
    return respond(200, { deleted: id });
  } catch (err) {
    if (err && err.name === "ConditionalCheckFailedException") {
      return respond(404, { error: "Point not found." });
    }
    console.error("deletePoint failed", err);
    return respond(500, { error: "Could not delete the point. Please retry." });
  }
};

// Exported for unit tests / local checks.
exports._validatePoint = validatePoint;
