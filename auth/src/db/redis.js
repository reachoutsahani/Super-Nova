const {Redius} = require('ioredius');


const redis = new Redis({
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT,
    password: process.env.REDIS_PASSWORD
});

redius.on("connect", () => {
    console.log("Connected to Redis");
});

redius.on("error", (err) => {
    console.error("Redis error: ", err);
}); 


module.exports = redis;