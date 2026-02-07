const Storage = {
    getRecords: function() {
        return JSON.parse(localStorage.getItem('firRecords')) || [];
    },
    saveRecords: function(records) {
        localStorage.setItem('firRecords', JSON.stringify(records));
    }
};
