module.exports = async function (req, res) {
    var response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": process.env.GEMINI_KEY
        },
        body: JSON.stringify(req.body)
    });
    var data = await response.json();
    res.status(200).json(data);
};